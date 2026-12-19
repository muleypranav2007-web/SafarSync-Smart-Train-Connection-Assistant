# SafarSync – Smart Train Connection Assistant

SafarSync is a railway journey-planning and connection-monitoring prototype. It helps passengers assess whether a delayed first train could cause them to miss a connecting train, understand the time available for a platform transfer, receive risk alerts, and review alternative services.

> **Prototype status:** The current project is a demonstration built around sample railway data and simulated train delays. It does not connect to live railway running-status feeds or issue real railway bookings. The AWS services shown in the dashboard are represented by local, AWS-compatible service adapters in the current demo implementation.

---

## 1. Introduction

Missing a connecting train can disrupt an entire journey, particularly when the first train is delayed or the passenger must change platforms at a busy station. SafarSync is designed to make this situation easier to understand.

A passenger can enter the details of two train legs, specify platform-transfer and safety-buffer requirements, and evaluate the connection. The application calculates the remaining connection window, assigns a risk status, and displays alternative train options from its demonstration timetable.

The project demonstrates how an event-driven railway assistance workflow can be modelled using a web application and AWS-inspired backend components.

## 2. Problem Statement

Passengers travelling through connecting stations may have limited time to transfer between trains. Delays to the first train, delays to the connecting service, platform changes, walking time, and reduced visibility can all affect whether the connection is achievable.

Passengers may not have enough information to decide whether to continue towards the connecting platform or prepare for another service.

**SafarSync addresses this problem by:**

- Evaluating the time remaining between the first train's estimated arrival and the connecting train's estimated departure.
- Including platform-transfer time and a configurable safety buffer.
- Applying an additional buffer adjustment for the selected fog-severity level.
- Classifying the connection as `SAFE`, `AT RISK`, or `MISSED`.
- Displaying alternative services from a sample timetable.
- Recording alerts and monitoring activity for review.

## 3. Project Objectives

1. Provide a simple interface for entering and managing two-leg train journeys.
2. Calculate connection feasibility using arrival time, departure time, train delays, transfer time, and safety buffers.
3. Demonstrate how changing delay and fog conditions affect connection risk.
4. Identify alternative trains from the available demonstration timetable.
5. Maintain a journey history and notification log.
6. Demonstrate scheduled monitoring and alert workflows.
7. Organise the backend around AWS service responsibilities so that the prototype can serve as a starting point for a future cloud integration.

## 4. Main Features

### 4.1 Journey Planner

- Enter passenger and journey details.
- Add first-train and connecting-train information.
- Specify stations, scheduled times, platforms, and estimated delays.
- Configure platform-transfer time and safety-buffer duration.
- Evaluate a journey before saving it.

### 4.2 Connection-Risk Evaluation

The risk engine calculates the effective connection window and compares it with the time required to transfer safely.

The main calculation is:

```text
Raw connection time =
  Scheduled connection gap
  + Connecting train delay
  - First train delay

Required transfer time =
  Platform-transfer time
  + Effective safety buffer

Remaining safety margin =
  Raw connection time
  - Required transfer time
```

The engine accounts for overnight time crossings when comparing arrival and departure times.

The prototype uses three connection statuses:

| Status      | Meaning                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------- |
| `SAFE`    | The connection window meets the transfer-time and safety-buffer requirement.              |
| `AT RISK` | There is time to make the platform transfer, but the full safety buffer is not available. |
| `MISSED`  | The available connection window is shorter than the platform-transfer time.               |

Fog severity can increase the effective safety buffer. In the current implementation, `DENSE` adds 4 minutes and `SEVERE` adds 8 minutes; `CLEAR` and `MODERATE` add no extra minutes.

### 4.3 Delay and Fog Simulation

- Change the first train's delay.
- Optionally change the connecting train's delay.
- Change the fog-severity setting.
- Recalculate the connection status.
- Observe status changes and the corresponding alert workflow.

### 4.4 Alternative Train Suggestions

- Search the sample timetable for services departing from the transfer station.
- Prefer alternatives matching the destination when available.
- Estimate the time available after arrival and platform transfer.
- Display projected connection status and service details.
- Allow a selected demonstration alternative to replace the connecting train in the saved journey.

Alternative services are drawn from bundled sample data, not a live railway timetable.

### 4.5 Journey Dashboard and History

- View total, monitored, safe, at-risk, and missed journeys.
- Inspect a selected journey and its transfer timeline.
- Review saved journeys and their latest evaluations.
- Search and filter journey history.
- Export journey history to CSV.
- Delete journeys that are no longer required.

### 4.6 Notifications

- Create informational, warning, and critical notification records.
- View notification history.
- Acknowledge notifications.
- Trigger a test notification.
- Avoid repeatedly alerting for an unchanged risk state during scheduled monitoring.

In Demo Mode, notifications are recorded locally. They are not delivered as real SMS messages, emails, or push notifications.

### 4.7 Scheduled Monitoring

- Enable or pause periodic journey checks.
- Configure the monitoring interval.
- Run a manual monitoring check.
- Review monitor runs, status changes, and generated alerts.

The current scheduled monitor is implemented with a local server timer. It demonstrates the intended EventBridge workflow but is not an actual Amazon EventBridge rule.

### 4.8 Cloud Pipeline Reference

The dashboard includes a reference to the intended AWS service responsibilities, configuration names, and deployment settings. This is an architecture and integration guide for the prototype, not proof that the AWS resources have been deployed.

## 5. System Workflows

### Workflow 1: Plan and Evaluate a Journey

1. The passenger opens the Journey Planner.
2. The passenger enters first-train details and connecting-train details.
3. The passenger provides the transfer station, platform-transfer duration, safety buffer, and fog-severity setting.
4. The frontend sends the journey information to the Express API.
5. The backend validates the submitted information.
6. The connection-risk engine calculates the estimated arrival, effective departure, connection window, required transfer time, and remaining safety margin.
7. The application displays the resulting status and any available alternatives.
8. The passenger can save the journey for monitoring.

### Workflow 2: Simulate a Delay

1. The user selects a saved journey.
2. The user changes the first-train delay, connecting-train delay, or fog-severity level.
3. The frontend submits the simulation to the backend.
4. The risk engine recalculates the connection.
5. The backend compares the new status with the previous status.
6. If the status crosses into `AT RISK` or `MISSED`, a corresponding notification record is created.
7. The dashboard refreshes to show the updated journey and notification.

### Workflow 3: Monitor Saved Journeys

1. The user enables scheduled monitoring.
2. The local scheduler periodically selects journeys marked for monitoring.
3. The risk engine reevaluates each selected journey.
4. The backend records the monitoring run and updates journey evaluations.
5. A notification record is created when a monitored journey enters a risk state that has not already been alerted.
6. The user reviews the monitoring results in the dashboard.

### Workflow 4: Review an Alternative Train

1. The risk engine checks the bundled timetable for candidate services.
2. It prioritises services matching the transfer station and destination.
3. It estimates the time available after the passenger arrives and completes the platform transfer.
4. It assigns a projected status to each candidate.
5. The user reviews the alternatives and may select one.
6. The saved journey is updated to use the selected demonstration service.

### Workflow 5: Review and Acknowledge Notifications

1. The user opens the Notifications section.
2. The application displays notification records with their severity, journey, message, and suggested train where available.
3. The user acknowledges a notification.
4. The backend updates the notification record and the dashboard refreshes.

## 6. Technologies Used

| Technology                               | Purpose                                          |
| ---------------------------------------- | ------------------------------------------------ |
| React 19                                 | Component-based frontend interface               |
| TypeScript                               | Type-safe frontend and backend development       |
| Vite                                     | Frontend development server and production build |
| Tailwind CSS 4                           | Styling and responsive layouts                   |
| Lucide React                             | Interface icons                                  |
| Node.js                                  | Backend JavaScript runtime                       |
| Express                                  | REST API and application server                  |
| `tsx`                                  | Running the TypeScript server during development |
| JSON file storage                        | Persistent local Demo Mode data                  |
| Amazon EventBridge (target architecture) | Scheduled connection monitoring                  |
| AWS Lambda (target architecture)         | Connection-risk evaluation                       |
| Amazon DynamoDB (target architecture)    | Journey and notification persistence             |
| Amazon SNS (target architecture)         | Passenger alert delivery                         |

### AWS service mapping

| AWS service | Intended responsibility            | Current prototype behaviour                                    |
| ----------- | ---------------------------------- | -------------------------------------------------------------- |
| EventBridge | Trigger periodic monitoring        | Local Node.js timer runs scheduled checks                      |
| Lambda      | Execute the connection-risk engine | TypeScript risk-engine function runs in the application server |
| DynamoDB    | Store journeys and notifications   | JSON-backed local repository stores records                    |
| SNS         | Deliver passenger alerts           | Local notifier creates notification records                    |

The current repository does not include a complete deployment of these AWS resources or the production AWS SDK integrations. The AWS names describe the intended architecture and service-compatible responsibilities.

## 7. System Architecture

SafarSync follows a frontend/backend architecture with service modules that represent the responsibilities of the planned AWS components.

```text
                    Passenger / User
                           |
                           v
                React + TypeScript UI
              (Vite / Tailwind CSS)
                           |
                           | REST / JSON
                           v
                  Express API Server
                           |
           +---------------+----------------+
           |               |                |
           v               v                v
     Risk Engine      Local Scheduler   API Validation
   (Lambda-style)   (EventBridge-style)
           |               |
           +---------------+
                           |
              +------------+------------+
              |            |            |
              v            v            v
        Local JSON     Local Alert   Sample Railway
        Repository     Notifier      Timetable
       (DynamoDB-      (SNS-style)
        compatible)
              |
              v
        Journey, notification,
        and monitor history
```

### Architecture components

- **Frontend:** React components provide the dashboard, journey planner, journey history, notifications, transfer timeline, and cloud-pipeline reference.
- **API layer:** Express exposes REST endpoints for journey management, evaluation, delay simulation, alternative selection, notifications, and monitoring.
- **Risk engine:** A TypeScript module evaluates connection feasibility and calculates alternative train options.
- **Repository:** The repository abstraction persists demo journeys, notifications, monitor runs, and scheduler state in a local JSON file.
- **Scheduler:** A server-side timer periodically evaluates monitored journeys.
- **Notifier:** The notifier creates and stores notification records for the user interface.

### Connection-risk logic

The engine considers:

- First-train scheduled arrival and delay.
- Connecting-train scheduled departure and delay.
- Platform-transfer duration.
- Base safety-buffer duration.
- Fog-severity adjustment.
- Alternative service departure times.

The result includes an estimated arrival, effective connecting-train departure, raw connection window, required transfer time, remaining safety margin, risk reason, recommended action, and alternative services.

## 8. Project Folder Structure

```text
safarsync/
│
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .env.example
├── .gitignore
├── README.md
├── server.ts
│
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   │
│   ├── assets/
│   │   └── images/
│   │       └── night_railway_fog_banner_1797618929651.jpg
│   │
│   ├── components/
│   │   ├── StatusIndicator.tsx
│   │   ├── TransferTimeline.tsx
│   │   ├── OverviewView.tsx
│   │   ├── JourneyPlannerView.tsx
│   │   ├── JourneyHistoryView.tsx
│   │   ├── NotificationsView.tsx
│   │   └── CloudPipelineView.tsx
│   │
│   └── lib/
│       ├── api.ts
│       └── types.ts
│
├── server/
│   ├── types.ts
│   ├── sampleData.ts
│   ├── validation.ts
│   ├── config.ts
│   │
│   └── aws/
│       ├── lambdaRiskEngine.ts
│       ├── dynamoRepository.ts
│       ├── snsNotifier.ts
│       └── eventBridgeScheduler.ts
│
└── data/
    └── safarsync-store.json
```

### Important directories and files

- `src/components/` – Main user-interface views and reusable components.
- `src/lib/api.ts` – Frontend API client.
- `src/lib/types.ts` – Frontend data types.
- `server.ts` – Express server and REST API routes.
- `server/aws/lambdaRiskEngine.ts` – Connection-risk calculation and alternative-train logic.
- `server/aws/dynamoRepository.ts` – Local JSON-backed persistence abstraction.
- `server/aws/snsNotifier.ts` – Notification-record creation.
- `server/aws/eventBridgeScheduler.ts` – Scheduled monitoring implementation.
- `server/sampleData.ts` – Demonstration stations, timetable, and initial journeys.
- `server/validation.ts` – Request validation.
- `server/config.ts` – Application and AWS-oriented configuration.
- `data/` – Local Demo Mode data store.

## 9. Installation and Setup

### Prerequisites

- Node.js 20.19+ or 22.12+ recommended.
- npm.
- Git (optional, for cloning the repository).
- A code editor such as Visual Studio Code.

### Step 1: Extract or clone the project

If you downloaded the project ZIP, extract it and open a terminal in the project folder.

Alternatively, clone your repository:

```bash
git clone [https://github.com/muleypranav2007-web/SafarSync-Smart-Train-Connection-Assistant]
cd safarsync
```

Replace `https://github.com/muleypranav2007-web/SafarSync-Smart-Train-Connection-Assistant` with the URL of your own repository.

### Step 2: Install dependencies

```bash
npm install
```

### Step 3: Configure environment variables

Create a `.env` file in the project root. For a local demonstration, the following configuration is sufficient:

```env
PORT=3000
DATA_MODE=demo
AWS_REGION=ap-south-1
```

Demo Mode is the default. It uses the local JSON-backed store and simulated service adapters. AWS credentials are not required for the local demonstration.

The project also includes `.env.example` with additional AWS-oriented configuration names for future integration.

### Step 4: Start the development server

```bash
npm run dev
```

The application server starts on:

```text
http://localhost:3000
```

Open that address in a web browser.

### Step 5: Create a production frontend build

```bash
npm run build
```

The generated frontend assets are placed in the `dist/` directory.

### Step 6: Run the TypeScript checks

```bash
npm run lint
```

This runs the TypeScript compiler without emitting build files.

### Available npm scripts

| Command             | Description                                                         |
| ------------------- | ------------------------------------------------------------------- |
| `npm run dev`     | Starts the Express server with the Vite development middleware      |
| `npm run build`   | Builds the frontend for production                                  |
| `npm run preview` | Starts the Vite preview server for the built frontend               |
| `npm run lint`    | Runs TypeScript type checking                                       |
| `npm run clean`   | Removes generated build output and the configured server build file |

## 10. Limitations

1. **No live train tracking:** Train status and delay values are based on demonstration data and user-controlled simulation.
2. **Sample timetable only:** Alternative train suggestions are generated from the timetable bundled with the project.
3. **No real ticket booking:** Selecting an alternative updates the prototype journey record; it does not reserve or purchase a ticket.
4. **Simulated notifications:** The current notifier stores alert records locally. It does not send real SMS, email, or push notifications.
5. **Local scheduler:** Scheduled monitoring uses a Node.js timer rather than a deployed EventBridge rule.
6. **Local persistence:** Demo Mode stores records in a JSON file. It is not a managed, highly available database.
7. **AWS integration is not deployed:** The service modules demonstrate AWS-oriented responsibilities, but production AWS resources, IAM policies, SDK clients, and deployment infrastructure still need to be configured and implemented.
8. **Transfer-time estimates:** Platform-transfer time and safety buffers are entered or selected in the prototype. Actual station walking times may vary.
9. **Uncertain operational data:** The current risk engine does not consume live feed confidence, update freshness, or official railway disruption notices.
10. **Prototype reliability:** The application is intended for demonstration and evaluation, not as the sole source of information for making real travel decisions.

## 11. Future Enhancements

- Integrate an authorised, reliable live railway status and timetable API.
- Display update timestamps and data-confidence indicators.
- Add station-specific platform maps and realistic walking-time estimates.
- Improve risk prediction using historical delay patterns and live service updates.
- Implement real AWS Lambda functions and EventBridge schedules.
- Replace local JSON persistence with Amazon DynamoDB.
- Connect Amazon SNS to verified SMS or email notification channels.
- Add secure user authentication and passenger-specific journey management.
- Provide notification preferences and escalation rules.
- Integrate official booking or rebooking links where permitted.
- Add automated tests, monitoring, structured logging, and deployment pipelines.
- Improve accessibility and support additional languages.

## 12. Acknowledgement

We would like to thank our mentors, faculty members, organisers, and everyone who provided guidance and feedback during the development of SafarSync.
We also acknowledge the developers and maintainers of the open-source technologies used in this project, including React, TypeScript, Vite, Tailwind CSS, Express, and Lucide.

The railway data included in the current prototype is demonstration data and should not be treated as official railway information.

## 13. Hackathon Team Details

| No.  |     Name       | 
| ---- | -------------- |
| 1    |  Pranav Muley  |
| 2    |  Pranjal Kadu  | 
| 3    | Ruchika Bambal | 


**Hackathon Name :** WeMakeDevs × AWS Builder Center

**Team Name :** DATANINJA

**Project :** SafarSync – Smart Train Connection Assistant!

---

**SafarSync – Smart Train Connection Assistant**
*Smarter connections for a smoother journey.*
