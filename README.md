# CareerOS: An AI-Powered Career Operating System

> From career confusion to career clarity.

CareerOS is not another job portal, resume builder, or chatbot. It is one connected system that guides a student from "Where should I start?" to "How do I get selected?", with every module reading from and writing to a single **Career Profile Graph**.

**Live demo:** https://careeros-2177-249572117855.asia-east1.run.app
**Built for:** CareerOS Challenge, Build Day 4 December 2026, ACE Engineering College, Hyderabad (Google for Developers | Build with AI)

---

## Screenshots

<!-- Add 3-5 screenshots or a GIF here, e.g. -->
<!-- ![Overview](docs/overview.png) -->
<!-- ![Roadmap](docs/roadmap.png) -->
<!-- ![Career Agent](docs/agent.png) -->

---

## The Problem

Students have no shortage of information. They lack a clear, personalised path. Career advice is scattered across job portals, YouTube, resume tools, and chatbots that forget everything between sessions. CareerOS connects the entire journey in one place, so each step builds on the last.

---

## The 8 Building Blocks

| # | Module | Question it answers | What it does |
|---|--------|---------------------|--------------|
| 1 | **Discover** | Where should I start? | Takes branch, year, interests, strengths, and constraints, then recommends the top 3 best-fit career paths and saves the choice to the profile. Includes a zero-experience input mode. |
| 2 | **Roadmap** | What's next? | Generates a time-boxed weekly roadmap matched to the student's weekly hours and target role. Available as flowchart, timeline, and checklist views. Supports goal pivots. |
| 3 | **Learn & Upskill** | What should I learn? | Compares the profile against the target role, shows prioritised skill gaps and curated resources, and verifies skills with short quizzes. |
| 4 | **Build & Showcase** | What can I create? | Proposes weekend-scoped portfolio projects matched to verified skills, with milestone tasks and a rubric. |
| 5 | **Opportunities** | Where can I participate? | Finds live hackathons, open-source programs, and competitions using Google Search grounding, with real links. |
| 6 | **Professional Identity** | How do I present myself? | Compiles an ATS-friendly resume, LinkedIn headline and About section, GitHub profile README, and a public portfolio view from the profile, with a readiness score and top fixes. |
| 7 | **Internships & Jobs** | How do I get selected? | Searches grounded internship listings, compares the resume against a job description, tailors it, and runs a mock interview. Includes an application tracker. |
| 8 | **AI Career Agent** | Make everything connected | A persistent assistant with access to the full profile that explains recommendations and plans next steps. |

---

## How It All Connects

```
                    +-------------------------+
                    |   CAREER PROFILE GRAPH  |
                    |  skills, goals, roadmap |
                    |  projects, identity,    |
                    |  applications, score    |
                    +------------+------------+
                                 |
      reads / writes             |             reads / writes
   +------+------+------+-------+------+------+------+
   |      |      |      |       |      |      |      |
Discover Roadmap Learn  Build  Opps  Identity Jobs  Career Agent
   |      |      |      |       |      |      |      |
   +------> +----> +----> +-----> +----> +----> +----> (updates)
                                 |
                                 v
                  Readiness Score + Activity Feed
```

Examples of the connections:
- Choosing a career in **Discover** sets the target role for the **Roadmap**.
- **Roadmap** milestones decide which gaps appear in **Learn**.
- Passing a quiz in **Learn** verifies a skill, which updates **Identity** (resume bullets) and the **Readiness Score**.
- Completing a project in **Build** adds portfolio proof and recompiles the resume.
- Tailoring a resume in **Jobs** and marking an application as applied updates the funnel on the **Overview**.
- Every change is logged in the **Cross-Module Activity Feed**.

---

## Key Features

- **Shared Career Profile Graph:** one source of truth across all modules
- **Live Readiness Score** computed from verified skills, projects, identity, opportunities, and applications
- **Proactive nudges and "Where you are, What's next, Why"** guidance on the Overview
- **Google Search grounding** for real, current opportunities and internship listings
- **Quiz-verified skills** instead of self-reported ones
- **Goal Pivot:** change the target role and the plan adapts
- **Demo mode:** "Load Demo Student" fills the app with a realistic profile

---

## Tech Stack

- **Google AI Studio** for building and iterating
- **Gemini API** for structured JSON generation across modules
- **Google Search grounding** for live opportunities and listings
- **Firestore** for the Career Profile Graph
- **Google Cloud Run** for hosting
- Frontend: <!-- add your framework, e.g. React + Vite + Tailwind -->

---

## Run Locally

```bash
# 1. Clone
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>

# 2. Install dependencies
npm install

# 3. Set your API key
cp .env.example .env
# edit .env and set GEMINI_API_KEY to your own key
# (get one at https://aistudio.google.com)

# 4. Start
npm run dev
```

> **Never commit your real API key.** `.env` is listed in `.gitignore`; only `.env.example` (with placeholders) is committed.

---

## Try It in 3 Minutes

1. Open the live demo and click **Load Demo Student**.
2. On **Overview**, see the readiness score, activity feed, and next recommended step.
3. Visit **Roadmap** and **Learn** to see the plan and verified skills.
4. Open **Identity** to see the compiled resume, LinkedIn text, and README.
5. Go to **Internships & Jobs**, paste a job description under **JD Gap & Tailor**, then try a **Mock Interview**.
6. Ask the **Career Agent**: "What should I do this week?"

---

## Notes

- The app uses Gemini API quota. If you see an "AI is busy" message, wait a moment and retry.
- Demo data is clearly labelled and can be cleared with **Reset**.

---

## Author

Solo project by **Tarani Dontha**

---

## License

<!-- e.g. MIT -->
