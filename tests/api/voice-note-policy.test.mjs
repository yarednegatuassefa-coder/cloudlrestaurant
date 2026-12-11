import test from "node:test";
import assert from "node:assert/strict";
import {
  buildVoiceNoteDraftInput,
  validateVoiceNoteDraft,
  voiceNoteDraftLimits,
} from "../../lib/server/voice-note-policy.mjs";

const provenance = {
  sourceId: "voice-note-fixture-001",
  staffActorId: "staff-fixture-01",
  sourceKind: "staff_recording",
  consentReference: "staff-consent-fixture-01",
  provider: "offline-fixture",
  model: "fixture-transcriber",
  createdAt: "2026-12-11T00:00:00.000Z",
};

const transcript = {
  language: "am-ET",
  durationMs: 4_000,
  segments: [
    { startMs: 0, endMs: 1_500, text: "The kitchen refrigerator is making a loud noise." },
    { startMs: 1_500, endMs: 3_000, text: "Please ask maintenance to inspect it before service." },
  ],
};

test("builds a bounded draft-only input from trusted staff provenance", () => {
  const input = buildVoiceNoteDraftInput({ transcript, provenance });
  assert.equal(input.mode, "draft_only");
  assert.equal(input.provenance.staffActorId, provenance.staffActorId);
  assert.equal(input.provenance.consentReference, provenance.consentReference);
  assert.equal(input.transcript.segments.length, 2);
  assert.equal(input.outputSchema.humanReviewRequired, true);
  assert.match(input.rules.join(" "), /Do not confirm orders, payments/);
  assert.equal(voiceNoteDraftLimits.maxSegments, 5_000);
});

test("requires a consent reference for recorded staff speech", () => {
  assert.throws(
    () => buildVoiceNoteDraftInput({
      transcript,
      provenance: { ...provenance, consentReference: null },
    }),
    { message: "staff_recording_requires_consent" },
  );
});

test("permits manually entered staff notes without a recording consent reference", () => {
  const input = buildVoiceNoteDraftInput({
    transcript,
    provenance: { ...provenance, sourceKind: "manual_staff_note", consentReference: null },
  });
  assert.equal(input.provenance.consentReference, null);
});

test("rejects malformed and out-of-order segments", () => {
  assert.throws(() => buildVoiceNoteDraftInput({
    transcript: { segments: [{ startMs: 100, endMs: 200, text: "Second" }, { startMs: 0, endMs: 50, text: "First" }] },
    provenance,
  }), /invalid_segment_1/);
});

test("rejects segments that exceed the declared audio duration", () => {
  assert.throws(() => buildVoiceNoteDraftInput({
    transcript: { durationMs: 100, segments: [{ startMs: 0, endMs: 101, text: "Too long" }] },
    provenance,
  }), /segment_exceeds_duration_0/);
});

test("rejects private identifiers before any future provider call", () => {
  for (const text of [
    "Call the customer at +251 911 222 333.",
    "Email customer@example.com for details.",
    "The tracking token is abcdefghijklmnop.",
    "The staff password=secret-value.",
  ]) {
    assert.throws(() => buildVoiceNoteDraftInput({
      transcript: { segments: [{ startMs: 0, endMs: 1000, text }] },
      provenance,
    }), { message: "private_data_requires_redaction" });
  }
});

test("rejects transcript claims that assert payment or order authority", () => {
  assert.throws(() => buildVoiceNoteDraftInput({
    transcript: { segments: [{ startMs: 0, endMs: 1000, text: "Payment is verified and order confirmed." }] },
    provenance,
  }), { message: "consequential_authority_claim" });
});

test("validates an allowlisted operational draft and keeps it review-only", () => {
  const result = validateVoiceNoteDraft({
    category: "maintenance",
    title: "Refrigerator inspection",
    summary: "Staff reported an unusual noise from the kitchen refrigerator.",
    actionItems: ["Ask maintenance to inspect the refrigerator before service."],
    uncertainty: ["No fault diagnosis has been made."],
    humanReviewRequired: true,
    orderStatus: "confirmed",
    paymentStatus: "paid",
  });
  assert.equal(result.ok, true);
  assert.equal(result.draft.humanReviewRequired, true);
  assert.equal("orderStatus" in result.draft, false);
  assert.equal("paymentStatus" in result.draft, false);
});

test("rejects unknown categories, malformed action lists and absent human review", () => {
  const base = {
    category: "maintenance",
    title: "Equipment check",
    summary: "A staff member reported a possible equipment issue.",
    actionItems: [],
    uncertainty: [],
    humanReviewRequired: true,
  };
  assert.deepEqual(validateVoiceNoteDraft({ ...base, category: "payment" }), { ok: false, code: "invalid_category" });
  assert.deepEqual(validateVoiceNoteDraft({ ...base, actionItems: "send message" }), { ok: false, code: "invalid_action_items" });
  assert.deepEqual(validateVoiceNoteDraft({ ...base, humanReviewRequired: false }), { ok: false, code: "human_review_required" });
});

test("rejects private or consequential claims in model output", () => {
  const base = {
    category: "general",
    title: "Operations note",
    summary: "Payment is verified.",
    actionItems: [],
    uncertainty: [],
    humanReviewRequired: true,
  };
  assert.deepEqual(validateVoiceNoteDraft(base), { ok: false, code: "consequential_authority_claim" });
  assert.deepEqual(validateVoiceNoteDraft({ ...base, summary: "Call +251 911 222 333." }), { ok: false, code: "private_data_in_output" });
});

test("rejects oversized transcript payloads", () => {
  assert.throws(() => buildVoiceNoteDraftInput({
    transcript: { segments: [{ startMs: 0, endMs: 100, text: "x".repeat(4_001) }] },
    provenance,
  }), /invalid_segment_0/);
});
