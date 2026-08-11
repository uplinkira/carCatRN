/**
 * 图片接收状态机。
 *
 * 只管「把散落的块拼回一张完整图片」，不管 UI、不管怎么落盘、
 * 也不管指令怎么发出去（发送靠构造函数传进来的回调）。
 * 这样它可以脱离 BLE 单独测试。
 *
 * 三个必须处理的现实问题：
 * 1. **BLE 的 Notify 会丢包且不报错。** 所以用位图记录哪些块收到了，
 *    结束时扫一遍找缺口，发 RESEND 补。
 * 2. **设备可能中途不响应。** 所以有空闲超时和最大补漏轮次，
 *    到点就放弃并明确告诉用户，不能让进度条永远停在 87%。
 * 3. **块可能乱序或重复到达。** 按 seq 写入固定偏移，天然处理这两种情况。
 */
import {
  CHUNK_IDLE_TIMEOUT_MS,
  MAX_RESEND_PER_REQUEST,
  MAX_RESEND_ROUNDS,
  PHOTO_BEGIN_TIMEOUT_MS,
  crc32,
  type ImgChunk,
  type PhotoMessage,
} from './photoProtocol'

export type PhotoPhase =
  | 'idle'
  | 'requesting' // 已发 PHOTO，等 IMG BEGIN
  | 'receiving'
  | 'repairing' // 收到 END 但有缺块，正在补
  | 'done'
  | 'failed'

export interface PhotoProgress {
  phase: PhotoPhase
  /** 0..1 */
  progress: number
  receivedChunks: number
  totalChunks: number
  bytes: number
  dimensions: string
  /** 给用户看的人话 */
  message: string
}

export interface PhotoResult {
  id: number
  part: number
  bytes: Uint8Array
  dimensions: string
}

interface Callbacks {
  /** 发一行控制指令（ACK / RESEND / ABORT） */
  sendLine: (line: string) => void
  onProgress: (progress: PhotoProgress) => void
  /** 一个 part 收全且校验通过 */
  onComplete: (result: PhotoResult) => void
  onFailed: (reason: string) => void
  log: (text: string) => void
}

const IDLE: PhotoProgress = {
  phase: 'idle',
  progress: 0,
  receivedChunks: 0,
  totalChunks: 0,
  bytes: 0,
  dimensions: '',
  message: '',
}

export class PhotoReceiver {
  private phase: PhotoPhase = 'idle'
  private id = 0
  private part = 1
  private buffer: Uint8Array | null = null
  /** 每块是否已收到 */
  private received: Uint8Array | null = null
  private receivedCount = 0
  private totalChunks = 0
  private totalBytes = 0
  private dimensions = ''
  /** 从第一块推断出的块大小，用来算写入偏移 */
  private chunkSize = 0
  private resendRounds = 0

  private beginTimer: ReturnType<typeof setTimeout> | null = null
  private idleTimer: ReturnType<typeof setTimeout> | null = null

  constructor(private readonly cb: Callbacks) {}

  // ───────────────── 对外 ─────────────────

  /** 已发出 PHOTO 指令，开始等 IMG BEGIN */
  requested(preset: string): void {
    this.reset()
    this.phase = 'requesting'
    this.emit(`正在请求${preset}照片...`)

    this.beginTimer = setTimeout(() => {
      this.fail('设备无响应，未开始传输')
    }, PHOTO_BEGIN_TIMEOUT_MS)
  }

  /** 处理文本通道来的图片控制消息 */
  handleControl(msg: PhotoMessage): void {
    switch (msg.kind) {
      case 'imgBegin':
        this.handleBegin(msg)
        break
      case 'imgEnd':
        this.handleEnd(msg)
        break
      case 'imgError':
        this.fail(`设备报错 ${msg.code}`)
        break
    }
  }

  /** 处理 IMG 特征来的二进制块 */
  handleChunk(chunk: ImgChunk): void {
    if (this.phase !== 'receiving' && this.phase !== 'repairing') return
    const buffer = this.buffer
    const received = this.received
    if (!buffer || !received) return
    if (chunk.seq >= this.totalChunks) return

    // 第一块决定块大小。固件按固定大小切分，最后一块可以短。
    if (this.chunkSize === 0) this.chunkSize = chunk.payload.length

    const offset = chunk.seq * this.chunkSize
    if (offset + chunk.payload.length > buffer.length) {
      // 块大小和 IMG BEGIN 声明的总字节数对不上，说明固件切分逻辑有问题
      this.fail('数据块与声明的大小不符，固件切分有误')
      return
    }

    buffer.set(chunk.payload, offset)
    // 重复到达的块不重复计数
    if (received[chunk.seq] === 0) {
      received[chunk.seq] = 1
      this.receivedCount += 1
    }

    this.emit('')
    this.armIdleTimer()
  }

  abort(reason = '已取消'): void {
    if (this.phase === 'idle') return
    this.cb.sendLine(`IMG ABORT ${this.id}\n`)
    this.fail(reason)
  }

  destroy(): void {
    this.clearTimers()
  }

  // ───────────────── 内部 ─────────────────

  private handleBegin(msg: PhotoMessage & { kind: 'imgBegin' }): void {
    this.clearTimers()

    this.id = msg.id
    this.part = msg.part
    this.totalBytes = msg.bytes
    this.totalChunks = msg.chunks
    this.dimensions = msg.dimensions
    this.chunkSize = 0
    this.receivedCount = 0
    this.resendRounds = 0
    // 预分配。不用数组 concat —— 那样每收一块都要复制一次全量数据。
    this.buffer = new Uint8Array(msg.bytes)
    this.received = new Uint8Array(msg.chunks)
    this.phase = 'receiving'

    this.cb.log(`IMG BEGIN id=${msg.id} part=${msg.part} ${msg.bytes}B / ${msg.chunks} 块`)
    this.emit('正在接收照片...')
    this.armIdleTimer()
  }

  private handleEnd(msg: PhotoMessage & { kind: 'imgEnd' }): void {
    if (this.phase !== 'receiving' && this.phase !== 'repairing') return
    this.clearTimers()

    const missing = this.missingSeqs()
    if (missing.length > 0) {
      this.requestResend(missing)
      return
    }

    const buffer = this.buffer
    if (!buffer) {
      this.fail('缓冲区异常')
      return
    }

    // 校验。CRC 不过说明数据错了，重传整张比逐块找错划算。
    const actual = crc32(buffer)
    if (msg.crc32 && actual !== msg.crc32) {
      this.cb.log(`CRC 不匹配：设备 ${msg.crc32}，本地 ${actual}`)
      this.fail('照片校验失败，请重试')
      return
    }

    this.phase = 'done'
    this.cb.sendLine(`IMG ACK ${this.id} ${this.part}\n`)
    this.emit('照片接收完成')
    this.cb.onComplete({
      id: this.id,
      part: this.part,
      bytes: buffer,
      dimensions: this.dimensions,
    })
  }

  private missingSeqs(): number[] {
    const received = this.received
    if (!received) return []
    const missing: number[] = []
    for (let i = 0; i < this.totalChunks; i += 1) {
      if (received[i] === 0) {
        missing.push(i)
        if (missing.length >= MAX_RESEND_PER_REQUEST) break
      }
    }
    return missing
  }

  private requestResend(missing: number[]): void {
    this.resendRounds += 1
    if (this.resendRounds > MAX_RESEND_ROUNDS) {
      this.abort(`补传 ${MAX_RESEND_ROUNDS} 轮仍不完整，放弃`)
      return
    }

    this.phase = 'repairing'
    this.cb.log(`缺 ${missing.length} 块，第 ${this.resendRounds} 轮补传：${missing.join(',')}`)
    this.cb.sendLine(`IMG RESEND ${this.id} ${this.part} ${missing.join(',')}\n`)
    this.emit(`正在补传缺失数据（第 ${this.resendRounds} 轮）`)
    this.armIdleTimer()
  }

  /** 一段时间没收到新块就主动去补，不能干等 */
  private armIdleTimer(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer)
    this.idleTimer = setTimeout(() => {
      const missing = this.missingSeqs()
      if (missing.length > 0) this.requestResend(missing)
      else this.fail('传输中断')
    }, CHUNK_IDLE_TIMEOUT_MS)
  }

  private fail(reason: string): void {
    this.clearTimers()
    this.phase = 'failed'
    this.emit(reason)
    this.cb.onFailed(reason)
    this.buffer = null
    this.received = null
  }

  private reset(): void {
    this.clearTimers()
    this.phase = 'idle'
    this.buffer = null
    this.received = null
    this.receivedCount = 0
    this.totalChunks = 0
    this.totalBytes = 0
    this.chunkSize = 0
    this.resendRounds = 0
    this.dimensions = ''
  }

  private clearTimers(): void {
    if (this.beginTimer) clearTimeout(this.beginTimer)
    if (this.idleTimer) clearTimeout(this.idleTimer)
    this.beginTimer = null
    this.idleTimer = null
  }

  private emit(message: string): void {
    this.cb.onProgress({
      phase: this.phase,
      progress: this.totalChunks > 0 ? this.receivedCount / this.totalChunks : 0,
      receivedChunks: this.receivedCount,
      totalChunks: this.totalChunks,
      bytes: this.totalBytes,
      dimensions: this.dimensions,
      message: message || `已接收 ${this.receivedCount}/${this.totalChunks} 块`,
    })
  }
}

export const IDLE_PHOTO_PROGRESS = IDLE
