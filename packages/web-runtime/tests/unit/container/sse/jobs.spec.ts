import {
  ClientService,
  PreviewService,
  isJobPolledLocally,
  useAuthStore,
  useConfigStore,
  useMessages,
  useResourcesStore,
  useSharesStore,
  useSpacesStore,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { onSSEJobFinishedEvent } from '../../../../src/container/sse'
import { Router } from 'vue-router'
import { mock, mockDeep } from 'vitest-mock-extended'
import { createTestingPinia } from '@opencloud-eu/web-test-helpers'
import { Language } from 'vue3-gettext'
import PQueue from 'p-queue'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@opencloud-eu/web-pkg')>()),
  isJobPolledLocally: vi.fn(() => false)
}))

describe('job events', () => {
  describe('onSSEJobFinishedEvent', () => {
    it('keeps the job fields and shows a message for a completed job', () => {
      const mocks = getMocks()
      onSSEJobFinishedEvent({
        msg: jobMessage({ jobId: 'job1', pipeline: 'audio-steno', status: 'completed' }),
        ...mocks
      })
      expect(mocks.messageStore.showMessage).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'audio-steno: abgeschlossen', status: 'success' })
      )
    })
    it('shows the error of a failed job', () => {
      const mocks = getMocks()
      onSSEJobFinishedEvent({
        msg: jobMessage({ jobId: 'job1', pipeline: 'audio-steno', status: 'failed', error: '502' }),
        ...mocks
      })
      expect(mocks.messageStore.showMessage).toHaveBeenCalledWith(
        expect.objectContaining({ desc: '502', status: 'danger' })
      )
    })
    it('leaves the message to the polling of the tab that started the job', () => {
      vi.mocked(isJobPolledLocally).mockReturnValueOnce(true)
      const mocks = getMocks()
      onSSEJobFinishedEvent({
        msg: jobMessage({ jobId: 'job1', pipeline: 'audio-steno', status: 'completed' }),
        ...mocks
      })
      expect(mocks.messageStore.showMessage).not.toHaveBeenCalled()
    })
  })
})

function jobMessage(job: Record<string, unknown>) {
  return mock<MessageEvent>({ data: JSON.stringify(job) })
}

function getMocks() {
  createTestingPinia()
  return {
    resourcesStore: useResourcesStore(),
    spacesStore: useSpacesStore(),
    router: mockDeep<Router>(),
    messageStore: useMessages(),
    userStore: useUserStore(),
    sharesStore: useSharesStore(),
    configStore: useConfigStore(),
    authStore: useAuthStore(),
    clientService: mockDeep<ClientService>({ initiatorId: 'local1' }),
    previewService: mockDeep<PreviewService>(),
    resourceQueue: mockDeep<PQueue>(),
    language: mockDeep<Language>({ $gettext: vi.fn((message) => message) })
  }
}
