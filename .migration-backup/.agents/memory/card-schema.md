---
name: Career Platform CareerCard schema
description: Compact chip-format CareerCard model — what fields exist, why old long-text fields were dropped, and govt exam route pattern.
---

## CareerCard fields (current)

Compact, badge-style values only — NO sentence-length fields.

| Field | Type | Example |
|-------|------|---------|
| careerName | String | "Software Engineer" / "SSC CGL" |
| qualification | String | "B.Tech CS" / "Any Graduation" |
| salaryRange | String | "₹25K–₹3L+" |
| pathToAchieve | String (arrows) | "12th PCM → JEE → B.Tech CS" |
| competitionLevel | String enum | "Low" / "Moderate" / "High" / "Very High" |
| requiredSkills | String[] | ["Coding", "Logic"] |
| growthScope | String enum | "Low" / "Moderate" / "High" |
| workLifeBalance | String enum | "Low" / "Medium" / "High" |
| jobSecurity | String enum | "Low" / "Medium" / "High" |
| preparationCost | String | "₹2L–₹15L" |
| timeInvestment | String | "4 Years" |
| workEnvironment | String | "Office • Hybrid" |
| aiAutomationImpact | String enum | "Low Risk" / "Medium Risk" / "High Risk" / "Supportive" |
| backupOptions | String[] | ["Data Analyst"] |
| isExamRoute | Boolean @default(false) | true for grouped exam routes |
| jobsViaExam | String[] | ["Tax Inspector", "Auditor"] |
| recommendationRating | Int | 1–7 |

## Dropped fields
`whatItIs`, `whoItSuits`, `dailyLife` — were long sentences, replaced by compact chips. DB schema was updated via `prisma db push --accept-data-loss`.

## Government card pattern
Indian govt careers use two patterns:
- **Grouped exam routes** (SSC CGL, UPSC, State PSC, IBPS PO, etc.): `careerName` = exam name, `isExamRoute: true`, `jobsViaExam` = list of accessible posts.
- **Direct selection posts** (ISRO Scientist, HAL Engineer): `isExamRoute: false`, `jobsViaExam: []`.
Never use a single post title (e.g. "Income Tax Officer") as a careerName — it's accessed via a grouped exam.

## Minimum cards per rank
- Rank 1 (Best for you): 10 cards
- Rank 2 (2nd best): 15 cards
- Rank 3 (3rd best): 25 cards

If Gemini returns fewer, `generateGovtFillCards()` is called to pad with govt exam-route cards. Fill is non-fatal — if it fails, generation proceeds with fewer cards.

**Why:** Students need enough options to compare — low counts feel thin. Govt fill is always available since any eligible student qualifies for at least some exam routes.
