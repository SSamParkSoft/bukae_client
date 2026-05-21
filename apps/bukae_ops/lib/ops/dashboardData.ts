import 'server-only'

import {
  createOpsEventViewModels,
  createOpsDashboardViewModel,
  createUserProjectSummaries,
  type OpsFlowDropoffPeriodOption,
} from './dashboardViewModel'
import { getOpsDashboardData } from './events'

export async function getOpsDashboardViewModel(options: {
  flowDropoffPeriod?: OpsFlowDropoffPeriodOption
  includeAllEvents?: boolean
} = {}) {
  const dashboardData = await getOpsDashboardData({
    includeAllEvents: options.includeAllEvents,
  })

  return createOpsDashboardViewModel({
    events: dashboardData.dashboardEvents,
    sentryEvents: dashboardData.recentSentryEvents,
    flowDropoffPeriod: options.flowDropoffPeriod,
  })
}

export async function getUserProjectSummaries(userEmail: string) {
  const dashboardData = await getOpsDashboardData()
  const eventModels = createOpsEventViewModels(dashboardData.dashboardEvents)
  const coreEvents = eventModels.filter((e) => e.step !== 'mobile_pc_handoff')
  return createUserProjectSummaries(coreEvents, userEmail)
}
