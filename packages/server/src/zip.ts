// Many files as one .zip, one after the other as they come. Nothing in it is squeezed: films, pictures and pages already are.
import { crc32 } from 'node:zlib'

export type InZip = { name: string; bytes: Uint8Array }

/** The numbers of the format itself (PKWARE's APPNOTE). Names are in UTF-8. The day is always the same one, because a wrong day would be worse than none: the real ones are in the words. */
const FILE = 0x04034b50,
  IN_LIST = 0x02014b50,
  END = 0x06054b50,
  VERSION = 20,
  UTF8 = 0x0800,
  A_DAY = 0x0021
const FILE_HEAD = 30,
  LIST_HEAD = 46,
  END_SIZE = 22

export async function* zipOf(all: AsyncIterable<InZip>): AsyncGenerator<Uint8Array> {
  const list: Buffer[] = []
  let at = 0
  for await (const { name, bytes } of all) {
    const called = Buffer.from(name),
      head = Buffer.alloc(FILE_HEAD),
      row = Buffer.alloc(LIST_HEAD)
    // The same thirteen numbers stand before the file and in the list at the end, two places further.
    const says = (into: Buffer, from: number) => {
      into.writeUInt16LE(VERSION, from)
      into.writeUInt16LE(UTF8, from + 2)
      into.writeUInt16LE(A_DAY, from + 8)
      into.writeUInt32LE(crc32(bytes), from + 10)
      into.writeUInt32LE(bytes.length, from + 14)
      into.writeUInt32LE(bytes.length, from + 18)
      into.writeUInt16LE(called.length, from + 22)
    }
    head.writeUInt32LE(FILE)
    says(head, 4)
    row.writeUInt32LE(IN_LIST)
    row.writeUInt16LE(VERSION, 4)
    says(row, 6)
    row.writeUInt32LE(at, 42)
    list.push(row, called)
    at += FILE_HEAD + called.length + bytes.length
    yield head
    yield called
    yield bytes
  }
  const names = Buffer.concat(list),
    end = Buffer.alloc(END_SIZE)
  end.writeUInt32LE(END)
  end.writeUInt16LE(list.length / 2, 8)
  end.writeUInt16LE(list.length / 2, 10)
  end.writeUInt32LE(names.length, 12)
  end.writeUInt32LE(at, 16)
  yield names
  yield end
}
