import type { Kysely } from "kysely";

/**
 * Seed model prices for cost calculation.
 * Prices are per million tokens.
 */
export async function seed(db: Kysely<any>): Promise<void> {
  const modelPrices = [
    {
      model_key: "CLAUDE_4_5_SONNET",
      input: 3.0,
      output: 15.0,
      cache_writes: 3.75,
      cache_reads: 0.3,
    },
    {
      model_key: "CLAUDE_4_SONNET",
      input: 3.0,
      output: 15.0,
      cache_writes: 3.75,
      cache_reads: 0.3,
    },
    {
      model_key: "CLAUDE_4_6_SONNET",
      input: 3.0,
      output: 15.0,
      cache_writes: 3.75,
      cache_reads: 0.3,
    },
    {
      model_key: "CLAUDE_4_6_OPUS",
      input: 5.0,
      output: 25.0,
      cache_writes: 6.25,
      cache_reads: 0.5,
    },
    {
      model_key: "CLAUDE_4_5_OPUS",
      input: 5.0,
      output: 25.0,
      cache_writes: 6.25,
      cache_reads: 0.5,
    },
    {
      model_key: "CLAUDE_4_5_HAIKU",
      input: 1.0,
      output: 5.0,
      cache_writes: 1.25,
      cache_reads: 0.1,
    },
    {
      model_key: "GEMINI_3_PRO",
      input: 2.0,
      output: 12.0,
      cache_writes: 2.0,
      cache_reads: 0.2,
    },
    {
      model_key: "GEMINI_3_FLASH",
      input: 0.5,
      output: 3.0,
      cache_writes: 0.5,
      cache_reads: 0.05,
    },
    {
      model_key: "GPT_5_2",
      input: 1.75,
      output: 14.0,
      cache_writes: 0,
      cache_reads: 0.175,
    },
    {
      model_key: "GPT_5_4",
      input: 2.5,
      output: 15.0,
      cache_writes: 0,
      cache_reads: 0.25,
    },
    // Image generation models
    {
      model_key: "IMAGE_GEMINI_3_1_FLASH",
      input: 0.5,
      output: 60.0,
      cache_writes: 0,
      cache_reads: 0,
    },
    {
      model_key: "IMAGE_GPT_IMAGE_1",
      input: 10.0,
      output: 40.0,
      cache_writes: 0,
      cache_reads: 2.5,
    },
    {
      model_key: "IMAGE_GPT_IMAGE_1_5",
      input: 8.0,
      output: 32.0,
      cache_writes: 0,
      cache_reads: 2.0,
    },
  ];

  await db
    .insertInto("model_prices")
    .values(modelPrices)
    .onConflict((oc) =>
      oc.column("model_key").doUpdateSet({
        input: (eb: any) => eb.ref("excluded.input"),
        output: (eb: any) => eb.ref("excluded.output"),
        cache_writes: (eb: any) => eb.ref("excluded.cache_writes"),
        cache_reads: (eb: any) => eb.ref("excluded.cache_reads"),
        updated_at: new Date(),
      }),
    )
    .execute();

  console.log(`Seeded ${modelPrices.length} model prices`);
}
