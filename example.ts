#!/usr/bin/env -S deno
import {z} from "npm:zod@4.1"

function main() {
  const data: z.input<typeof InputType> = {
    name: "Should be removed",
    deeply: { nested: { datetime: "2025-11-15T18:27:32.257Z" } },
  }

  console.log("Using InputType directly:")
  const _parsed = InputType.parse(data)

  console.log("\nUsing MyCodec")
  const _parsed2 = MyCodec.parse(data)
}


const isoDatetimeToDate = z.codec(z.iso.datetime(), z.date(), {
  decode: (isoString) => logCall("decode", new Date(isoString)),
  encode: (date) => logCall("encode", date.toISOString()),
});

function logCall<T>(fnName: string, value: T): T {
  console.log(`${fnName}() called`)
  return value
}


type InputType = z.infer<typeof InputType>;
const InputType = z.strictObject({
  name: z.string().optional(),
  deeply: z.object({
    nested: z.object({
      datetime: isoDatetimeToDate,
    }),
  }),
});

type OutputType = z.infer<typeof OutputType>;
const OutputType = InputType.omit({ name: true });

// Example codec. Just removing the "name" field
const MyCodec = z.codec(InputType, OutputType, {
  decode: (input) => {
    const out: Omit<InputType, 'name'> & { name?: string } = {
      ...input,
    };
    delete out.name;
    // return out as any // ⬅️ would result in a runtime error.
    return OutputType.encode(out)
  },
  encode: (output) => InputType.decode(output),
});


if (import.meta.main) {
  main()
}