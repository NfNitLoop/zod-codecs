#!/usr/bin/env -S deno

import {z, ZodType} from "npm:zod@4.1"
import {assertThrows} from "jsr:@std/assert@1.0.15"

function main() {
  const data: z.input<typeof InputType> = {
    name: "Should be removed",
    deeply: { nested: { datetime: "2025-11-15T18:27:32.257Z" } },
  }

  console.log("InputType.parse:")
  const parsed = InputType.parse(data)
  console.log(JSON.stringify(parsed, null, 4))

  console.log("\nOutputType.parse()")
  const parsed2 = OutputType.parse(data)
  console.log(JSON.stringify(parsed2, null, 4))


  const allowedAtRuntime: OutputType = {
    deeply: { nested: { datetime: new Date() } },
    // @ts-expect-error name is not defined in OutputType:
    name: "deprecated name field"    
  }
  // However, it's allowed through .encode() because InputType says it's optional.
  console.log("\nOutputType.encode(allowedAtRuntime)")
  const encoded = OutputType.encode(allowedAtRuntime)
  console.log(JSON.stringify(encoded, null, 2))

  const failsAtRuntime: OutputType = {
    deeply: { nested: { datetime: new Date() } },
    // @ts-expect-error name is not defined in OutputType:
    name: 42 // Type mismatch w/ InputType, will still fail.    
  }

  assertThrows(encodingFailure)
  function encodingFailure() {  
    OutputType.encode(failsAtRuntime)
  }
}


const isoDatetimeToDate = z.codec(z.iso.datetime(), z.date(), {
  decode: (isoString) => logCall("decode", new Date(isoString)),
  encode: (date) => logCall("encode", date.toISOString()),
});

function logCall<T>(fnName: string, value: T): T {
  console.log(`${fnName}() called`)
  return value
}


// Note: with this change, `InputType` and `OutputType` are misnomers.
// I might rename them to `InputTypeDeprecated` and `InputType`,
// and only export the latter. Keeping names for smaller diffs for now.

type InputType = z.infer<typeof InputType>;
const InputType = z.strictObject({
  // deprecated field, can't remove from InputType w/o breaking backward compatibility:
  name: z.string().optional(), 
  
  deeply: z.object({
    nested: z.object({
      datetime: isoDatetimeToDate,
    }),
  }),
});

// Warning: Due to zodTypeAssertion, this codec is only meant to be used in a .pipe here.
// Don't `export` it for use elsewhere, it's not generally safe.
const DropDeprecatedInputFields = z.codec(
  // Note: We no longer translate between input/input types, since we use
  // this codec in a pipeline.
  zodTypeAssertion(InputType), // input
  zodTypeAssertion(InputType.omit({name: true})), // output
  {
  decode: (input) => {
    const out: Omit<InputType, 'name'> & { name?: string } = {
      ...input,
    };
    delete out.name;
    return out
  },
  encode: (output) => output,
});

type OutputType = z.infer<typeof OutputType>;
const OutputType = InputType.pipe(DropDeprecatedInputFields)

/**
 * WARNING:
 * This function is potentially dangerous in that it can let through
 * unchecked types without doing any validation on them. 
 * However, it's useful when paried w/ codecs that are ONLY
 * used when transforming between validated types, and avoids
 * the codec needing to execute redundant encode()/decode()s
 */
function zodTypeAssertion<Out>(_schema: ZodType<Out>): ZodType<Out, Out> {
  return z.custom<Out>((_value) => true )
}

if (import.meta.main) {
  main()
}