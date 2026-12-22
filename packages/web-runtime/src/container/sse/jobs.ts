import { z } from 'zod'
import { SseEventWrapperOptions } from './types'
import { isJobPolledLocally, removeActiveJob } from '@opencloud-eu/web-pkg'

/**
 * job-finished trägt den ganzen Job der JobEngine (jobId, pipeline, status, error). Das gemeinsame eventSchema der
 * Datei-Events kennt diese Felder nicht und würde sie verwerfen (zod entfernt unbekannte Schlüssel), daher ein eigenes
 * Schema und kein sseEventWrapper. Die Ergebnisdateien erscheinen in der Liste über postprocessing-finished.
 */
const jobFinishedSchema = z.object({
  jobId: z.string().optional(),
  pipeline: z.string().optional(),
  status: z.string().optional(),
  error: z.string().optional()
})

export function onSSEJobFinishedEvent({
  msg,
  messageStore
}: Omit<SseEventWrapperOptions, 'topic' | 'method'>) {
  let jobData: z.infer<typeof jobFinishedSchema>
  try {
    jobData = jobFinishedSchema.parse(JSON.parse(msg.data))
  } catch (parseError) {
    console.error('Unable to process sse event job-finished', parseError)
    return
  }
  console.debug("SSE event 'job-finished'", jobData)

  const status = jobData.status
  const pipeline = jobData.pipeline || 'Job'
  const jobId = jobData.jobId

  if (jobId) {
    removeActiveJob(jobId)
  }

  // begleitet dieser Tab den Job selbst, meldet die Abfrage (useJobProgress) das Ende
  if (jobId && isJobPolledLocally(jobId)) {
    return
  }

  if (status === 'completed') {
    messageStore.showMessage({
      title: `${pipeline}: abgeschlossen`,
      status: 'success'
    })
  } else if (status === 'failed') {
    messageStore.showMessage({
      title: `${pipeline}: fehlgeschlagen`,
      desc: jobData.error || '',
      status: 'danger'
    })
  }
}
