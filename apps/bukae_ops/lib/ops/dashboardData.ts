import 'server-only'

import { createOpsDashboardViewModel } from './dashboardViewModel'
import { getOpsDashboardData } from './events'

export async function getOpsDashboardViewModel() {
  const dashboardData = await getOpsDashboardData()

  return createOpsDashboardViewModel({
    events: dashboardData.dashboardEvents,
    sentryEvents: dashboardData.recentSentryEvents,
  })
}
