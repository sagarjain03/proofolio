import { describe, expect, it } from "vitest";
import { redactPersonalInfo } from "./redact.js";

describe("redactPersonalInfo", () => {
  it("removes emails", () => {
    expect(redactPersonalInfo("Mail: sagar.jain+jobs@gmail.com", "Sagar Jain")).toBe("Mail: [email]");
  });

  it.each([
    "+91 98765 43210",
    "+91-9876543210",
    "9876543210",
    "(022) 2345-6789",
    "+1 (415) 555-0132",
    "098765.43210",
  ])("removes phone %s", (phone) => {
    expect(redactPersonalInfo(`Phone: ${phone} | Pune`, "Sagar Jain")).toBe("Phone: [phone] | Pune");
  });

  it("removes links", () => {
    const out = redactPersonalInfo(
      "linkedin.com/in/sagarjain github.com/sagar-j https://sagar.dev www.example.com/me",
      "Sagar Jain",
    );
    expect(out).toBe("[link] [link] [link] [link]");
  });

  it("removes every part of the name, any case", () => {
    expect(redactPersonalInfo("SAGAR JAIN\nsagar built apps. Jain, S.", "Sagar Jain")).toBe(
      "[name] [name]\n[name] built apps. [name], S.",
    );
  });

  it("keeps normal skill text unchanged", () => {
    const text = "Skills: React, Node.js, Redis 7, Docker. Built 3 apps in 2024 with 99.9% uptime.";
    expect(redactPersonalInfo(text, "Sagar Jain")).toBe(text);
  });

  it("does not match a name part inside another word", () => {
    expect(redactPersonalInfo("Used Jainism dataset", "Sagar Jain")).toBe("Used Jainism dataset");
  });
});
