import React, { useState, useCallback, useMemo } from 'react'
import { SystemIcon } from './lib/SystemIcon.jsx'
import './FacultyManagement.css'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001'

const readJson = async (response) => {
  const text = await response.text()
  return text ? JSON.parse(text) : {}
}

export default function FacultyManagement({ db, setDb, user, toast }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [isFormVisible, setIsFormVisible] = useState(false)
  const [editingFaculty, setEditingFaculty] = useState(null)
  const [formData, setFormData] = useState({ abbreviation: '', name: '' })
  const [isLoading, setIsLoading] = useState(false)

  const notify = useCallback((message, type = 'success') => {
    if (typeof toast === 'function') {
      toast(message, type)
    }
  }, [toast])

  const formatTimestamp = useCallback((value) => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }, [])

  const refreshDb = useCallback(async () => {
    const response = await fetch(`${API_BASE}/api/db`)
    const payload = await readJson(response)
    setDb(payload)
  }, [setDb])

  const filteredFaculties = useMemo(() => {
    if (!db?.faculties || !Array.isArray(db.faculties)) return []
    const term = searchTerm.toLowerCase()
    return db.faculties.filter(
      (f) =>
        (f?.abbreviation || '').toLowerCase().includes(term) ||
        (f?.name || '').toLowerCase().includes(term)
    )
  }, [db?.faculties, searchTerm])

  const resetForm = useCallback(() => {
    setFormData({ abbreviation: '', name: '' })
    setEditingFaculty(null)
    setIsFormVisible(false)
  }, [])

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }, [])

  const handleEdit = useCallback((faculty) => {
    setEditingFaculty(faculty)
    setFormData({
      abbreviation: faculty.abbreviation || '',
      name: faculty.name || '',
    })
    setIsFormVisible(true)
  }, [])

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault()
      if (!formData.abbreviation.trim() || !formData.name.trim()) {
        notify('Please fill in all fields', 'error')
        return
      }

      const abbreviation = formData.abbreviation.trim().toUpperCase()
      const facultyName = formData.name.trim()

      const duplicateFaculty = (db.faculties || []).find((faculty) => {
        if (editingFaculty && faculty.id === editingFaculty.id) return false
        return faculty.abbreviation?.toUpperCase() === abbreviation || faculty.name?.toLowerCase() === facultyName.toLowerCase()
      })

      if (duplicateFaculty) {
        notify('Faculty abbreviation or name already exists', 'error')
        return
      }

      setIsLoading(true)
      try {
        const endpoint = editingFaculty
          ? `${API_BASE}/api/admin/faculties/${editingFaculty.id}`
          : `${API_BASE}/api/admin/faculties`

        const method = editingFaculty ? 'PUT' : 'POST'

        const response = await fetch(endpoint, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ abbreviation, name: facultyName }),
        })

        const result = await readJson(response)

        if (!response.ok) {
          notify(result.error || 'Operation failed', 'error')
          return
        }

        await refreshDb()

        notify(editingFaculty ? 'Faculty updated' : 'Faculty created', 'success')
        resetForm()
      } catch (error) {
        console.error('Faculty operation error:', error)
        notify('Failed to save faculty', 'error')
      } finally {
        setIsLoading(false)
      }
    },
    [formData, editingFaculty, db.faculties, refreshDb, notify, resetForm]
  )

  const handleDelete = useCallback(
    async (faculty) => {
      if (!confirm(`Delete faculty "${faculty.name}"? Associated courses cannot be deleted.`)) {
        return
      }

      setIsLoading(true)
      try {
        const response = await fetch(`${API_BASE}/api/admin/faculties/${faculty.id}`, {
          method: 'DELETE',
        })

        const result = await readJson(response)

        if (!response.ok) {
          notify(result.error || 'Delete failed', 'error')
          return
        }

        await refreshDb()

        notify('Faculty deleted', 'success')
      } catch (error) {
        console.error('Delete error:', error)
        notify('Failed to delete faculty', 'error')
      } finally {
        setIsLoading(false)
      }
    },
    [refreshDb, notify]
  )

  return (
    <div className="faculty-management">
      <div className="header">
        <h2>Faculty Management</h2>
        <button
          className="btn-primary"
          onClick={() => setIsFormVisible(!isFormVisible)}
          disabled={isLoading}
        >
          {isFormVisible ? 'Cancel' : '+ Add Faculty'}
        </button>
      </div>

      {isFormVisible && (
        <div className="form-container">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Faculty Abbreviation *</label>
              <input
                type="text"
                name="abbreviation"
                placeholder="e.g., CSCI"
                value={formData.abbreviation}
                onChange={handleInputChange}
                disabled={isLoading}
                maxLength="10"
              />
            </div>

            <div className="form-group">
              <label>Faculty Name *</label>
              <input
                type="text"
                name="name"
                placeholder="e.g., Faculty of Computer Science"
                value={formData.name}
                onChange={handleInputChange}
                disabled={isLoading}
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-success"
                disabled={isLoading}
              >
                {isLoading ? 'Saving...' : editingFaculty ? 'Update Faculty' : 'Create Faculty'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={resetForm}
                disabled={isLoading}
              >
                Reset
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="search-bar">
        <input
          type="text"
          placeholder="Search by abbreviation or name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {filteredFaculties.length === 0 ? (
        <div className="empty-state">
          <p>No faculties found</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="faculties-table">
            <thead>
              <tr>
                <th>Abbreviation</th>
                <th>Name</th>
                <th>Created</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFaculties.map((faculty) => (
                <tr key={faculty.id}>
                  <td className="abbr">{faculty.abbreviation}</td>
                  <td className="name">{faculty.name}</td>
                  <td className="date">{formatTimestamp(faculty.createdAt)}</td>
                  <td className="date subtle">{formatTimestamp(faculty.updatedAt || faculty.createdAt)}</td>
                  <td className="actions">
                    <button
                      className="btn-icon edit"
                      onClick={() => handleEdit(faculty)}
                      disabled={isLoading}
                      title="Edit faculty"
                    >
                      <SystemIcon name="pencil" size={14} />
                    </button>
                    <button
                      className="btn-icon delete"
                      onClick={() => handleDelete(faculty)}
                      disabled={isLoading}
                      title="Delete faculty"
                    >
                      <SystemIcon name="trash" size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
