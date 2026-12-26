# StudyPilot AI 📚

### Your Intelligent AI-Powered Study Companion

StudyPilot AI is a modern, AI-powered study management platform designed to help students organize their academic journey, study smarter, and stay consistent with their learning goals.

It combines personalized study planning, AI-powered learning assistance, revision notes, productivity tools, and performance analytics into one unified platform.

Built with modern full-stack technologies, StudyPilot AI aims to make studying more structured, productive, and personalized.

---

## ✨ Key Features

### 📊 Dashboard & Overview
- Personalized student dashboard.
- Overview of subjects, topics, and study activities.
- Quick access to important academic information.
- Study progress summaries.

### 📅 Smart Study Planner
- Create and manage personalized study schedules.
- Organize learning around subjects and topics.
- Track planned study sessions.
- Monitor completed and pending sessions.

### 📚 Subject & Topic Management
- Create, update, and delete subjects.
- Organize subjects into individual topics.
- Track topic completion status.
- Monitor learning progress across subjects.

### 🤖 AI Study Buddy
- Interactive AI-powered study assistant.
- Ask questions and receive contextual explanations.
- Subject and topic-based conversations.
- Persistent conversation history.
- Markdown-formatted AI responses.

### 📝 AI Revision Notes
- Generate revision notes using AI.
- Organize revision material by subject and topic.
- Save and manage generated notes.
- Update and delete revision notes.

### ⏱️ Focus Room (Pomodoro Timer)
- Dedicated Pomodoro productivity environment.
- Focus sessions and short breaks.
- Long-break support.
- Track focus sessions and productivity.

### 📈 Analytics & Progress Tracking
- Overall academic performance overview.
- Subject-wise study time analytics.
- Topic completion statistics.
- Daily and weekly study trends.
- Study goal progress tracking.

### 🔔 Notifications & Deadlines
- Create and manage academic deadlines.
- Track exams and assignments.
- Notification history.
- Notification filtering and pagination.
- Stay informed about important academic activities.

### 🔐 Authentication & Security
- Secure authentication using Clerk.
- Protected dashboard routes.
- User-specific data management.
- API authentication and authorization.
- Database-level ownership validation.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| UI Icons | Lucide React |
| Authentication | Clerk |
| Database | PostgreSQL (Neon) |
| ORM | Prisma |
| AI Integration | Google Gemini API |
| Validation | Zod |
| Deployment | Vercel |
| Version Control | Git & GitHub |

---

## 🏗️ Architecture

StudyPilot AI follows a modern full-stack architecture built around Next.js.

**Application Flow:**

1. **Frontend:** React and Next.js provide the interactive user interface.
2. **Authentication:** Clerk manages user authentication and identity.
3. **API Layer:** Next.js API routes handle application requests and business logic.
4. **Validation:** Zod validates incoming API data.
5. **Business Logic:** Service modules handle reusable application operations.
6. **Database:** Prisma ORM communicates with Neon PostgreSQL.
7. **AI Integration:** Google Gemini powers AI study assistance and revision generation.

---

## 📂 Project Structure

```text
my-app/
│
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│
├── public/
│
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   └── api/
│   │
│   ├── components/
│   │   ├── ui/
│   │   └── ...
│   │
│   ├── lib/
│   │   ├── ai/
│   │   ├── analytics/
│   │   ├── notifications/
│   │   ├── prisma.ts
│   │   └── ensure-user.ts
│   │
│   └── generated/
│       └── prisma/
│
├── .env.example
├── .gitignore
├── package.json
├── prisma.config.ts
└── README.md
```

*The structure above is a high-level overview. Individual folders may contain additional modules and components.*

---

## ⚙️ Getting Started

Follow these instructions to run StudyPilot AI locally.

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

### 2. Navigate to the Project

```bash
cd my-app
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root.

```env
# Database
DATABASE_URL=
DATABASE_URL_UNPOOLED=

# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=

# Google Gemini AI
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash

# Notifications / Scheduled Jobs
CRON_SECRET=
```

Add the actual values from your Neon, Clerk, and Google AI Studio dashboards.

### 5. Generate Prisma Client

```bash
npx prisma generate
```

### 6. Apply Database Migrations

For an existing migration-based database:

```bash
npx prisma migrate deploy
```

For local development when creating new migrations:

```bash
npx prisma migrate dev
```

### 7. Start the Development Server

```bash
npm run dev
```

Open your browser and visit:

```text
http://localhost:3000
```

---

## 🔑 Environment Variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `DATABASE_URL_UNPOOLED` | Direct/unpooled database connection |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key |
| `CLERK_SECRET_KEY` | Clerk secret key |
| `CLERK_WEBHOOK_SECRET` | Clerk webhook signing secret |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Gemini model configuration |
| `CRON_SECRET` | Secret used to protect scheduled API jobs |

**Important:** Never expose secret keys or commit your `.env` file to GitHub.

---

## 🔌 API Overview

StudyPilot AI uses Next.js API routes to handle application functionality.

Major API modules include:

| Module | Responsibility |
|---|---|
| Subjects | Subject management |
| Topics | Topic management and progress |
| Study Planner | Study schedule management |
| Deadlines | Academic deadline management |
| Pomodoro | Focus session tracking |
| Analytics | Study statistics and progress |
| AI Study Buddy | AI conversations |
| Revision Notes | AI-generated revision material |
| Notifications | Notification management |
| Clerk Webhooks | Authentication user synchronization |

All protected endpoints implement authentication and appropriate data ownership validation.

---

## 🚀 Deployment

StudyPilot AI is designed to be deployed using Vercel.

### Deployment Steps

1. Push the project to GitHub.
2. Import the repository into Vercel.
3. Configure all required environment variables.
4. Connect the Neon PostgreSQL database.
5. Configure Clerk production authentication and webhook endpoints.
6. Configure the Gemini API key.
7. Deploy the application.

Ensure database migrations are applied during deployment.

---

## 🔮 Future Enhancements

Potential improvements for future versions:

- Adaptive AI study schedules based on student performance.
- AI-generated quizzes and assessments.
- Spaced repetition and intelligent revision reminders.
- Advanced learning recommendations.
- Calendar integration.
- Gamification, achievements, and study streaks.
- More detailed academic performance reports.

---

## 🎯 Project Goals

StudyPilot AI was developed to explore how modern full-stack development and Generative AI can be combined to solve real-world academic productivity challenges.

The project demonstrates practical implementation of:

- Full-stack application development.
- REST API design and development.
- Relational database design.
- Authentication and authorization.
- AI and LLM integration.
- Data visualization and analytics.
- Productivity and notification systems.
- Cloud deployment.

---

## 👨‍💻 Developer

**Kirtesh Shirodkar**

MCA Student | Aspiring Full-Stack Developer

Interested in building modern web applications, AI-powered solutions, and scalable software systems.

- GitHub: [@kirteshshirodkar](https://github.com/kirteshshirodkar)

---

## 📄 License

This project is currently developed as a personal learning and portfolio project.

---

**StudyPilot AI — Study Smarter. Stay Focused. Achieve More.** 🚀