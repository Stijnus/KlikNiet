import test from "node:test";
import assert from "node:assert/strict";
import { getQuizQuestions, scoreQuizAnswers } from "./quiz";

test("getQuizQuestions: returns 6 scenarios with 4 scams and 2 legit per country", () => {
  for (const country of ["BE", "NL", "LU"] as const) {
    const questions = getQuizQuestions(country);
    assert.equal(questions.length, 6, `${country} should have 6 questions`);
    assert.equal(questions.filter((q) => q.isScam).length, 4);
    assert.equal(questions.filter((q) => !q.isScam).length, 2);
  }
});

test("getQuizQuestions: uses country-appropriate institutions and senders", () => {
  assert.ok(getQuizQuestions("BE").some((q) => q.institution === "KBC"));
  assert.ok(getQuizQuestions("NL").some((q) => q.institution === "Rabobank"));
  assert.ok(getQuizQuestions("LU").some((q) => q.institution === "Spuerkeess"));
});

test("scoreQuizAnswers: computes exact counts and percentage", () => {
  const questions = getQuizQuestions("BE");
  const allRight = Object.fromEntries(questions.map((q) => [q.id, q.isScam]));
  assert.deepEqual(scoreQuizAnswers(questions, allRight), { correct: 6, total: 6, percentage: 100 });

  const allWrong = Object.fromEntries(questions.map((q) => [q.id, !q.isScam]));
  assert.deepEqual(scoreQuizAnswers(questions, allWrong), { correct: 0, total: 6, percentage: 0 });

  assert.deepEqual(scoreQuizAnswers([], {}), { correct: 0, total: 0, percentage: 0 });
});
