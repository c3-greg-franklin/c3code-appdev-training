# Workspace Summary — AssetCare (package `assetCare`)

Read this first. Full narrative in `/README.md`; workshop steps in `/TRAINING.md`.

## Packages
- `assetCare` — the only package; the repository root is the package. App display name: **AssetCare**. C3 8.12.0+2, KV store = Cassandra.

## Backend types (`src/`)
- Entities: `Site`, `Asset` (mixes `MlSubject`; `latestRiskScore` pointer; member `sensorHistory(start,end,interval)` in `Asset.js`), `Technician`, `WorkOrder` (`overdueFilter()`, member `changeStatus(newStatus)` in `WorkOrder.js`), `FailureEvent`, `AssetSensorSeries` (TimedDataHeader, interval HOUR), `AssetSensorReading` (TimedDataPoint, `@db(datastore='kv', partitionKeyField='parent')`, ids `<series>#<yyyyMMddHH>`), `AssetRiskScore` (id `<asset>-<yyyyMMdd>`), `AssetRiskModelVersion` (id = MlModel id, `model` → the *trained* MlModel UUID).
- Config: `AssetCareConfig` (Config+Singleton; `config/AssetCareConfig/AssetCareConfig.json`): dataAsOf 2026-12-07, riskBandHigh .7, riskBandMedium .4, versionLabel, finalVersionUrl.
- Services: `AssetCareService.appInfo()` (JS; capabilities via `Authorizer.isAuthorized(type, action, null, true)`), `AssetRiskFeatures` (Py; `FEATURES` list, lambda Feature.Sets `Asset#riskFeaturesV1` / `Asset#riskLabelV1`), `AssetRiskService` (Py; `train(notes)` claims py-sklearn_312, `promote(id)`, `score()`, `explainRisk(id)`), `AssetCareSetup` (`run()`, `loadSensorReadings` (Py), `loadWorkOrders`, `normalizeSensors`, `createTestUsers`, `status()`).
- Source type `src/source/SourceWorkOrder.c3typ` (+ `metadata/FileSourceSystem/AssetCareFiles`, `metadata/FileSourceCollection/WorkOrdersFeed`, `metadata/Transform/SourceWorkOrder-WorkOrder.js`).
- Metrics: SimpleMetric `AverageVibration/AverageTemperature/MaxTemperature/AveragePressure/PressureStdDev` (path `sensorSeries`); CompoundMetric `AverageVibration7d/30d`, `VibrationTrend`, `MaxTemperature7d`, `AverageTemperature30d`, `TemperatureRise`, `PressureStdDev7d = window('STDDEV', AveragePressure, -7, 7)`.
- Roles: `metadata/Role/AssetCare.Role.Admin.json`, `AssetCare.Role.Technician.json` (dataPermissions `… site.technicians.email == _context.userId`). UserGroups created by `UserGroup.upsertSeededGroups()`.
- CronJob seed `seed/CronJob/assetcare-daily-scoring.json` → `AssetRiskService.score` daily 06:00 UTC.

## Training steps 1–2
- Not present in the base: `PartUsage`, its Databricks source/collection/transform and the `WorkOrder.partsUsed` / `totalPartsCost` / `costliestWorkOrders` additions were removed again (records deleted first). Attendees build them in steps 1–2 (see /TRAINING.md). Lessons kept there: catalog-qualified table name, `cdcOrder` + `fullSync: true` in the collection JSON, unquoted calc expressions, `refreshCalcFields` after a DI load.

## Data
- `data/Site|Technician|Asset|FailureEvent|AssetSensorSeries/*.csv` auto-load. `resource/data/sensor_readings.csv` (69,774) loaded by `AssetCareSetup.loadSensorReadings` (KV types can't be seeded from data/). `resource/data/work_orders.csv` (1,122) loaded through the DI pipeline by `AssetCareSetup.loadWorkOrders`. Generator: `resource/datagen/generate_data.py` (deterministic). part_usage is NOT shipped (Databricks, step 2).
- Test users: `maria.lopez@example.com` (Technician, NP), `assetcare.admin@example.com` (Admin). Switch with `<appUrl>/testidp/assumeUser/<id>`.

## UI (`ui/react/src`)
- `c3Action.ts` = skill reference (`c3Call`). `api/assetCareApi.ts` typed wrappers + `errorMessage`, `and`, `quote`, `daysBefore`; `api/types.ts` interfaces.
- `contexts/AppInfoProvider.tsx` (`useAppInfo()`), `components/common/{ErrorMessage,RiskBandBadge(+StatusBadge),Loading,FilterSelect,HeaderStatus,VersionSwitchButton}.tsx`, `components/charts/EChart.tsx` (echarts-for-react wrapper; design-system `Chart` needs React 19), `lib/format.ts`.
- Pages/routes (App.tsx, lazy): `/` DashboardPage, `/assets` AssetsPage, `/assets/:id` AssetDetailPage, `/work-orders` WorkOrdersPage, `/work-orders/:id` WorkOrderDetailPage, `/model` ModelPage. Nav in `config/navigation.ts`.
- Build: `VITE_C3_PKG=assetCare VITE_C3_ENV=env VITE_C3_APP=liveapp VITE_C3_BASE_URL=http://localhost:8080 npm run build` (env vars needed outside the UI service).
- **Agentix assistant side panel** (embed-agentix-chat skill): vendored lib `ui/agentix-chat-ui/` (never edit; `@c3/agentix-client-ui` = `file:../agentix-chat-ui`). `main.tsx` = QueryClientProvider (`@/clientProvider` queryClient) → TooltipProvider → `AssistantPanelProvider` → flex row [`HashRouter`+`App`, `AssistantPanel`] + `Toaster` (`components/ui/sonner.tsx`). `components/AssistantPanel/`: `AssistantPanelContext` (isOpen/hasOpened, sessionStorage), `AssistantPanel` (440px aside, lazy `NexusChatEmbed` in its own `MemoryRouter` at `/chat`, agentDefId `C3Agent`, sidebar+workspace off; mirrors `.dark` → `<html data-theme>`), `AssistantToggleButton` (TopNav actions). `VersionSwitchButton` shifts left while open. Router is now `react-router` v7 (no `react-router-dom`). Vite: `viteShared.ts` plugins + singleton pin + optimizeDeps escapes + fs.allow; tsc build uses `build-types/vendored-library.d.ts` stub. `globals.css` imports `tailwind-sources.css` + typography, re-scopes `--accent` on `.nexus-chat-embed`. Agentix mount: `Microservice.Config 'Nexus'.serviceAppUrl` = the cluster's Nexus URL (urlOnly; set per environment, not in the package). Unauthenticated preview shows "Agentix is unavailable." (expected). Check: `bash .claude/skills/embed-agentix-chat/scripts/verify_embed.sh ui` (check 3 greps the first CSS file found; real CSS is index*.css).

## Restart app
- `AssetCareSetup.startReset()` → AsyncAction `resetToBase()` (data + model only; ~2 min), `resetStatus(id)`. UI: `components/common/RestartAppButton.tsx` in the SideNav footer (icon + confirm modal, polls 5 s, reloads). Visible when `appInfo.user.canReset` (Authorizer on `AssetCareSetup.startReset`). Base types list `BASE_ENTITY_TYPES` in `AssetCareSetup.js`. Package files are read with `C3.pkg().file(rel).readString()` (Pkg.Store#content NPEs inside AsyncAction); list `src/*.c3typ` and `src/**/*.c3typ` separately.

## Key decisions
- All screen data = direct entity fetches so data permissions apply; no aggregating service methods.
- `isOverdue` not a calc field (can't read config) → `WorkOrder.overdueFilter()` + UI flag from `appInfo.dataAsOf`.
- One Lambda Feature.Set (metric features via `Asset.evalMetrics`) instead of `Feature.fromMetric`: a Feature.Set is metric-only or lambda-only on 8.12.
- `stddev(normalized.data.x)` per interval NPEs on single-reading days → PressureStdDev7d uses `window('STDDEV', AveragePressure, …)`.
- `MlModel.train()` returns a new trained MlModel (UUID); routes point at it; version card links it.
