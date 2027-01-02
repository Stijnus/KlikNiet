import test from "node:test";
import assert from "node:assert/strict";

import type { AlertItem } from "../domain/scan";
import {
  getDirectoryOrganizations,
  matchAlertsForOrganization,
  searchDirectoryOrganizations,
} from "./directory";

function makeAlert(overrides: Partial<AlertItem>): AlertItem {
  return {
    id: "alert-1",
    title: "Test alert",
    summary: "Test summary",
    tag: "Safeonweb",
    risk: "high_risk",
    source: "Safeonweb",
    country: "BE",
    createdAt: "2027-01-01T10:00:00.000Z",
    ...overrides,
  };
}

test("directory returns organizations scoped by country", () => {
  const be = getDirectoryOrganizations("BE");
  const nl = getDirectoryOrganizations("NL");
  const lu = getDirectoryOrganizations("LU");
  assert.ok(be.length >= 30);
  assert.ok(nl.length >= 8);
  assert.ok(lu.length >= 5);
  assert.ok(be.every((org) => org.country === "BE"));
  assert.ok(nl.every((org) => org.country === "NL"));
  assert.ok(lu.every((org) => org.country === "LU"));
});

test("directory search matches by name, official domain, alias, and phone digits", () => {
  assert.ok(searchDirectoryOrganizations("BE", "kbc").some((o) => o.id === "be-kbc"));
  assert.ok(searchDirectoryOrganizations("BE", "secure4u").some((o) => o.id === "be-kbc"));
  assert.ok(searchDirectoryOrganizations("BE", "016432000").some((o) => o.id === "be-kbc"));
  assert.ok(searchDirectoryOrganizations("BE", "antwerpen.be").some((o) => o.id === "be-stad-antwerpen"));
  assert.equal(searchDirectoryOrganizations("BE", "rabobank").length, 0);
});

test("directory category filter narrows results cleanly", () => {
  const cities = searchDirectoryOrganizations("BE", "", "city");
  assert.ok(cities.length >= 10);
  assert.ok(cities.every((o) => o.category === "city"));
});

test("matchAlertsForOrganization links relevant alerts by keyword without false substring matches", () => {
  const ing = getDirectoryOrganizations("BE").find((o) => o.id === "be-ing")!;
  const alerts = [
    makeAlert({ id: "a1", title: "Valse ING-mail over kaartvernieuwing", summary: "Phishing namens ING België" }),
    makeAlert({ id: "a2", title: "Waarschuwing voor oplichting bij pakketlevering", summary: "Algemene melding" }),
    makeAlert({ id: "a3", title: "ING phishing in NL", country: "NL" }),
  ];
  const matched = matchAlertsForOrganization(ing, alerts);
  assert.deepEqual(matched.map((a) => a.id), ["a1"]);
});
