# Phase 1 – legacy backend resources (intentionally left untouched)

Retired features were removed from the app only. No tables, records, storage, policies or functions were changed.

| Retired feature | Backend resources still present |
|---|---|
| Wellness Score | `wellness_score_history` table |
| Progress Photos | `progress_photos` table, `progress-photos` storage bucket (+ policies) |
| Goals / milestones | `goals`, `goal_milestones` tables |
| Habit tracking | `habit_logs` table |
| Personal reminders | `user_reminders` table (provider notification tables are retained, not legacy) |
| Voice journal | voice-related columns on `journal_entries` (if any); recordings were stored locally in the browser |
| Community / Planner / Timer | no dedicated backend confirmed |

`delete-account` and data export still reference some of these tables; keep them until a planned cleanup decides retention.
