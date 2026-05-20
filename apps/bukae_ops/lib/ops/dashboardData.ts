import 'server-only'

import { createOpsEventViewModels, createOpsDashboardViewModel, createUserProjectSummaries } from './dashboardViewModel'
import { getOpsDashboardData } from './events'

export async function getOpsDashboardViewModel() {
  const dashboardData = await getOpsDashboardData()

  return createOpsDashboardViewModel({
    events: dashboardData.dashboardEvents,
    sentryEvents: dashboardData.recentSentryEvents,
  })
}

export async function getUserProjectSummaries(userEmail: string) {
  const dashboardData = await getOpsDashboardData()
  const eventModels = createOpsEventViewModels(dashboardData.dashboardEvents)
  const coreEvents = eventModels.filter((e) => e.step !== 'mobile_pc_handoff')
  return createUserProjectSummaries(coreEvents, userEmail)
}
