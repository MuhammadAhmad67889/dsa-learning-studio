import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { modules } from "./seed-data/curriculum";

const prisma = new PrismaClient();

async function seedCurriculum() {
  for (const moduleSeed of modules) {
    const moduleRow = await prisma.module.upsert({
      where: { slug: moduleSeed.slug },
      update: {
        title: moduleSeed.title,
        description: moduleSeed.description,
        order: moduleSeed.order,
      },
      create: {
        slug: moduleSeed.slug,
        title: moduleSeed.title,
        description: moduleSeed.description,
        order: moduleSeed.order,
      },
    });

    for (const lessonSeed of moduleSeed.lessons) {
      const lesson = await prisma.lesson.upsert({
        where: { slug: lessonSeed.slug },
        update: {
          moduleId: moduleRow.id,
          title: lessonSeed.title,
          description: lessonSeed.description,
          order: lessonSeed.order,
          // A lesson with no content yet keeps its content column empty
          // (null); Prisma needs the field omitted, not set to null.
          ...(lessonSeed.content ? { content: lessonSeed.content } : {}),
          durationMinutes: lessonSeed.durationMinutes,
        },
        create: {
          slug: lessonSeed.slug,
          moduleId: moduleRow.id,
          title: lessonSeed.title,
          description: lessonSeed.description,
          order: lessonSeed.order,
          ...(lessonSeed.content ? { content: lessonSeed.content } : {}),
          durationMinutes: lessonSeed.durationMinutes,
        },
      });

      if (lessonSeed.problem) {
        const problemSeed = lessonSeed.problem;
        const problem = await prisma.problem.upsert({
          where: { slug: problemSeed.slug },
          update: {
            lessonId: lesson.id,
            title: problemSeed.title,
            description: problemSeed.description,
            difficulty: problemSeed.difficulty,
            starterCode: problemSeed.starterCode,
            language: problemSeed.language,
            timeLimitMs: problemSeed.timeLimitMs,
            memoryLimitMb: problemSeed.memoryLimitMb,
          },
          create: {
            slug: problemSeed.slug,
            lessonId: lesson.id,
            title: problemSeed.title,
            description: problemSeed.description,
            difficulty: problemSeed.difficulty,
            starterCode: problemSeed.starterCode,
            language: problemSeed.language,
            timeLimitMs: problemSeed.timeLimitMs,
            memoryLimitMb: problemSeed.memoryLimitMb,
          },
        });

        // Test cases are replaced wholesale on re-seed so stale cases
        // never linger next to the current problem text.
        await prisma.testCase.deleteMany({ where: { problemId: problem.id } });
        await prisma.testCase.createMany({
          data: problemSeed.testCases.map((testCase) => ({
            problemId: problem.id,
            input: testCase.input,
            expectedOutput: testCase.expectedOutput,
            isHidden: testCase.isHidden,
            order: testCase.order,
          })),
        });
      }

      if (lessonSeed.quiz) {
        const quiz = await prisma.quiz.upsert({
          where: { lessonId: lesson.id },
          update: {},
          create: { lessonId: lesson.id },
        });

        await prisma.quizQuestion.deleteMany({ where: { quizId: quiz.id } });
        await prisma.quizQuestion.createMany({
          data: lessonSeed.quiz.map((question) => ({
            quizId: quiz.id,
            question: question.question,
            options: question.options,
            correctIndex: question.correctIndex,
            explanation: question.explanation,
            order: question.order,
          })),
        });
      }
    }
  }
}

async function seedDemoUser() {
  if (process.env.SEED_DEMO !== "true") {
    console.log("Demo user skipped: SEED_DEMO is not 'true'.");
    return;
  }

  const demoPassword = process.env.DEMO_PASSWORD;
  if (!demoPassword) {
    console.log(
      "Demo user skipped: SEED_DEMO is true but DEMO_PASSWORD is not set."
    );
    return;
  }

  await prisma.user.upsert({
    where: { email: "demo@example.com" },
    update: {},
    create: {
      email: "demo@example.com",
      passwordHash: await hashPassword(demoPassword),
      role: "STUDENT",
      emailVerified: true,
    },
  });
  console.log("Demo user seeded: demo@example.com (role STUDENT).");
}

async function main() {
  await seedCurriculum();
  console.log(`Seeded ${modules.length} modules.`);
  await seedDemoUser();
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
