import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import ResumesPage from './ResumesPage'

vi.mock('../api/client')
vi.mock('../auth/useAuth')

const DETAIL = {
  id: 1,
  file_name: 'jane.pdf',
  uploaded_at: '2026-12-03T12:00:00+05:30',
  extracted_text: 'Python and Docker',
  education: null,
  experience: 'Intern, Acme Corp',
  skills: [
    { name: 'Python', category: 'Programming Languages' },
    { name: 'Docker', category: 'Cloud and DevOps' },
  ],
}

function pdf(name = 'jane.pdf') {
  return new File(['%PDF-1.4'], name, { type: 'application/pdf' })
}

function mockApi({ list = [], upload = DETAIL } = {}) {
  apiRequest.mockImplementation((path, options) => {
    if (options?.method === 'POST') {
      return upload instanceof Error ? Promise.reject(upload) : Promise.resolve(upload)
    }
    return Promise.resolve(list)
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuth.mockReturnValue({ logout: vi.fn() })
})

describe('ResumesPage', () => {
  it('lists uploaded resumes', async () => {
    mockApi({ list: [{ id: 1, file_name: 'jane.pdf', uploaded_at: '2026-12-03T12:00:00Z' }] })
    render(<ResumesPage />)

    const list = await screen.findByRole('list', { name: 'Uploaded resumes' })

    expect(list).toHaveTextContent('jane.pdf')
  })

  it('shows a message when there are no resumes', async () => {
    mockApi()
    render(<ResumesPage />)

    expect(await screen.findByText('No resumes uploaded yet.')).toBeInTheDocument()
  })


  it('deletes a resume after confirmation', async () => {
    mockApi({ list: [{ id: 1, file_name: 'jane.pdf', uploaded_at: '2026-12-03T12:00:00Z' }] })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<ResumesPage />)
    await screen.findByRole('list', { name: 'Uploaded resumes' })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(apiRequest).toHaveBeenCalledWith('/api/resumes/1', { method: 'DELETE' })
  })
  

  it('uploads a PDF and shows skills grouped by category', async () => {
    mockApi()
    render(<ResumesPage />)
    await screen.findByText('No resumes uploaded yet.')
    const user = userEvent.setup()

    await user.upload(screen.getByLabelText('Resume (PDF)'), pdf())
    await user.click(screen.getByRole('button', { name: 'Upload' }))

    expect(await screen.findByText('Python')).toBeInTheDocument()
    expect(screen.getByText('Programming Languages')).toBeInTheDocument()
    expect(screen.getByText('Cloud and DevOps')).toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledWith(
      '/api/resumes',
      expect.objectContaining({ method: 'POST', formData: expect.any(FormData) }),
    )
  })

  it('says when education was not detected', async () => {
    mockApi()
    render(<ResumesPage />)
    await screen.findByText('No resumes uploaded yet.')
    const user = userEvent.setup()

    await user.upload(screen.getByLabelText('Resume (PDF)'), pdf())
    await user.click(screen.getByRole('button', { name: 'Upload' }))

    expect(await screen.findByText('Intern, Acme Corp')).toBeInTheDocument()
    expect(screen.getByText(/Not detected/)).toBeInTheDocument()
  })

  it('refuses to upload without choosing a file', async () => {
    mockApi()
    render(<ResumesPage />)
    await screen.findByText('No resumes uploaded yet.')
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Upload' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a PDF file first.')
  })

  it('rejects a non-PDF file without calling the API', async () => {
    mockApi()
    render(<ResumesPage />)
    await screen.findByText('No resumes uploaded yet.')
    const user = userEvent.setup({ applyAccept: false })

    await user.upload(screen.getByLabelText('Resume (PDF)'), pdf('notes.txt'))
    await user.click(screen.getByRole('button', { name: 'Upload' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Only .pdf files are accepted.')
    expect(apiRequest).not.toHaveBeenCalledWith(
      '/api/resumes',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('shows the server message for a scanned PDF', async () => {
    mockApi({ upload: new Error('No readable text found. Scanned or image-only PDFs are not supported yet.') })
    render(<ResumesPage />)
    await screen.findByText('No resumes uploaded yet.')
    const user = userEvent.setup()

    await user.upload(screen.getByLabelText('Resume (PDF)'), pdf())
    await user.click(screen.getByRole('button', { name: 'Upload' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Scanned')
  })
})