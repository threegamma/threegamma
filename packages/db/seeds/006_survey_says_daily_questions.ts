import type { Kysely } from "kysely";

export async function seed(db: Kysely<any>): Promise<void> {
  // Get today and next few days for seeding
  const today = new Date();
  const dates = [];

  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    dates.push(date.toISOString().split("T")[0]);
  }

  // Seed questions for the next week
  const questions = [
    {
      date: dates[0],
      question: "Name something people do at the beach",
      answers: JSON.stringify([
        { rank: 1, text: "Swimming", points: 40 },
        { rank: 2, text: "Sunbathing", points: 25 },
        { rank: 3, text: "Building sandcastles", points: 15 },
        { rank: 4, text: "Playing volleyball", points: 10 },
        { rank: 5, text: "Reading", points: 6 },
        { rank: 6, text: "Walking", points: 4 },
      ]),
    },
    {
      date: dates[1],
      question: "Name something people eat at a picnic",
      answers: JSON.stringify([
        { rank: 1, text: "Sandwiches", points: 35 },
        { rank: 2, text: "Fruit", points: 28 },
        { rank: 3, text: "Chips", points: 16 },
        { rank: 4, text: "Salad", points: 10 },
        { rank: 5, text: "Drinks", points: 7 },
        { rank: 6, text: "Dessert", points: 4 },
      ]),
    },
    {
      date: dates[2],
      question: "Name something you find in a kitchen",
      answers: JSON.stringify([
        { rank: 1, text: "Refrigerator", points: 38 },
        { rank: 2, text: "Stove", points: 27 },
        { rank: 3, text: "Sink", points: 16 },
        { rank: 4, text: "Dishes", points: 9 },
        { rank: 5, text: "Utensils", points: 6 },
        { rank: 6, text: "Microwave", points: 4 },
      ]),
    },
    {
      date: dates[3],
      question: "Name a reason people are late",
      answers: JSON.stringify([
        { rank: 1, text: "Traffic", points: 42 },
        { rank: 2, text: "Overslept", points: 26 },
        { rank: 3, text: "Lost track of time", points: 14 },
        { rank: 4, text: "Couldn't find keys", points: 8 },
        { rank: 5, text: "Bad weather", points: 6 },
        { rank: 6, text: "Got distracted", points: 4 },
      ]),
    },
    {
      date: dates[4],
      question: "Name something people do on a first date",
      answers: JSON.stringify([
        { rank: 1, text: "Have dinner", points: 40 },
        { rank: 2, text: "Go to movies", points: 24 },
        { rank: 3, text: "Talk", points: 16 },
        { rank: 4, text: "Hold hands", points: 10 },
        { rank: 5, text: "Walk", points: 6 },
        { rank: 6, text: "Kiss", points: 4 },
      ]),
    },
    {
      date: dates[5],
      question: "Name something you need for camping",
      answers: JSON.stringify([
        { rank: 1, text: "Tent", points: 38 },
        { rank: 2, text: "Sleeping bag", points: 28 },
        { rank: 3, text: "Food", points: 15 },
        { rank: 4, text: "Flashlight", points: 10 },
        { rank: 5, text: "Water", points: 5 },
        { rank: 6, text: "Matches", points: 4 },
      ]),
    },
    {
      date: dates[6],
      question: "Name a popular pizza topping",
      answers: JSON.stringify([
        { rank: 1, text: "Pepperoni", points: 45 },
        { rank: 2, text: "Cheese", points: 24 },
        { rank: 3, text: "Sausage", points: 12 },
        { rank: 4, text: "Mushrooms", points: 9 },
        { rank: 5, text: "Peppers", points: 6 },
        { rank: 6, text: "Olives", points: 4 },
      ]),
    },
  ];

  // Seed Survey Says Daily questions
  await db
    .insertInto("game_surveysaysdaily_questions")
    .values(questions)
    .onConflict((oc) => oc.column("date").doNothing())
    .execute();

  console.log(`Seeded ${questions.length} questions for Survey Says Daily`);
}
