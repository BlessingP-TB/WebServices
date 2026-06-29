import React, { useState, useCallback, useMemo } from 'react'
import { SystemIcon } from './lib/SystemIcon.jsx'
import './AcademicCourseManagement.css'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001'

const readJson = async (response) => {
  const text = await response.text()
  return text ? JSON.parse(text) : {}
}

export default function AcademicCourseManagement({ db, setDb, user, toast }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedFacultyId, setSelectedFacultyId] = useState('')
  const [isFormVisible, setIsFormVisible] = useState(false)
  const [editingCourse, setEditingCourse] = useState(null)
  const [formData, setFormData] = useState({
    facultyId: '',
    name: '',
    durationYears: '3',
  })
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

  const coursesByFaculty = useMemo(() => {
    const map = new Map()
    if (db?.academicCourses && Array.isArray(db.academicCourses)) {
      for (const course of db.academicCourses) {
        const list = map.get(course.facultyId) || []
        list.push(course)
        map.set(course.facultyId, list)
      }
    }
    return map

  }, [db?.academicCourses])
  const filteredCourses = useMemo(() => {
    if (!db?.academicCourses || !Array.isArray(db.academicCourses)) return []
    let filtered = db.academicCourses

    if (selectedFacultyId) {
      filtered = filtered.filter((c) => c.facultyId === selectedFacultyId)
    }

    const term = searchTerm.toLowerCase()
    return filtered.filter((c) => (c?.name || '').toLowerCase().includes(term))
  }, [db?.academicCourses, selectedFacultyId, searchTerm])

  const resetForm = useCallback(() => {
    setFormData({ facultyId: '', name: '', durationYears: '3' })
    setEditingCourse(null)
    setIsFormVisible(false)
  }, [])

  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }, [])

  const handleEdit = useCallback((course) => {
    setEditingCourse(course)
    setFormData({
      facultyId: course.facultyId,
      name: course.name,
      durationYears: String(course.durationYears || 3),
    })
    setIsFormVisible(true)
  }, [])

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault()
      if (!formData.facultyId || !formData.name.trim() || !formData.durationYears) {
        notify('Please fill in all fields', 'error')
        return
      }

      const years = Number.parseInt(formData.durationYears, 10)
      if (!Number.isFinite(years) || years <= 0) {
        notify('Duration must be a positive number', 'error')
        return
      }

      const selectedFaculty = (db.faculties || []).find((faculty) => faculty.id === formData.facultyId)
      if (!selectedFaculty) {
        notify('Please select a valid faculty', 'error')
        return
      }

      const courseName = formData.name.trim()
      const duplicateCourse = (db.academicCourses || []).find((course) => {
        if (editingCourse && course.id === editingCourse.id) return false
        return course.facultyId === formData.facultyId && course.name?.toLowerCase() === courseName.toLowerCase()
      })

      if (duplicateCourse) {
        notify('Course name already exists for this faculty', 'error')
        return
      }

      setIsLoading(true)
      try {
        const endpoint = editingCourse
          ? `${API_BASE}/api/admin/academic-courses/${editingCourse.id}`
          : `${API_BASE}/api/admin/academic-courses`

        const method = editingCourse ? 'PUT' : 'POST'

        const response = await fetch(endpoint, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            facultyId: formData.facultyId,
            name: courseName,
            durationYears: years,
          }),
        })

        const result = await readJson(response)

        if (!response.ok) {
          notify(result.error || 'Operation failed', 'error')
          return
        }

        await refreshDb()

        notify(editingCourse ? 'Course updated' : 'Course created', 'success')
        resetForm()
      } catch (error) {
        console.error('Course operation error:', error)
        notify('Failed to save course', 'error')
      } finally {
        setIsLoading(false)
      }
    },
    [formData, editingCourse, db.academicCourses, db.faculties, refreshDb, notify, resetForm]
  )

  const handleDelete = useCallback(
    async (course) => {
      if (!confirm(`Delete course "${course.name}"? Associated modules cannot be deleted.`)) {
        return
      }

      setIsLoading(true)
      try {
        const response = await fetch(`${API_BASE}/api/admin/academic-courses/${course.id}`, {
          method: 'DELETE',
        })

        const result = await readJson(response)

        if (!response.ok) {
          notify(result.error || 'Delete failed', 'error')
          return
        }

        await refreshDb()

        notify('Course deleted', 'success')
      } catch (error) {
        console.error('Delete error:', error)
        notify('Failed to delete course', 'error')
      } finally {
        setIsLoading(false)
      }
    },
    [refreshDb, notify]
  )

  const facultyName = (facultyId) => {
    const faculty = db.faculties?.find((f) => f.id === facultyId)
    return faculty ? `${faculty.abbreviation} - ${faculty.name}` : 'Unknown'
  }

  return (
    <div className="academic-course-management">
      <div className="header">
        <h2>Academic Course Management</h2>
        <button
          className="btn-primary"
          onClick={() => setIsFormVisible(!isFormVisible)}
          disabled={isLoading}
        >
          {isFormVisible ? 'Cancel' : '+ Add Course'}
        </button>
      </div>

      {isFormVisible && (
        <div className="form-container">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Faculty *</label>
              <select
                name="facultyId"
                value={formData.facultyId}
                onChange={handleInputChange}
                disabled={isLoading}
              >
                <option value="">Select a faculty</option>
                {(db?.faculties || []).map((faculty) => (
                  <option key={faculty.id} value={faculty.id}>
                    {faculty.abbreviation} - {faculty.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Course Name *</label>
              <input
                type="text"
                name="name"
                placeholder="e.g., Bachelor of Science in Computer Science"
                value={formData.name}
                onChange={handleInputChange}
                disabled={isLoading}
              />
            </div>

            <div className="form-group">
              <label>Duration (Years) *</label>
              <input
                type="number"
                name="durationYears"
                min="1"
                max="10"
                value={formData.durationYears}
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
                {isLoading ? 'Saving...' : editingCourse ? 'Update Course' : 'Create Course'}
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

      <div className="filters">
        <div className="search-bar">
          <input
            type="text"
            placeholder="Search courses..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="faculty-filter">
          <select
            value={selectedFacultyId}
            onChange={(e) => setSelectedFacultyId(e.target.value)}
          >
            <option value="">All Faculties</option>
            {(db?.faculties || []).map((faculty) => (
              <option key={faculty.id} value={faculty.id}>
                {faculty.abbreviation} - {faculty.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredCourses.length === 0 ? (
        <div className="empty-state">
          <p>No courses found</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="courses-table">
            <thead>
              <tr>
                <th>Faculty</th>
                <th>Course Name</th>
                <th>Duration</th>
                <th>Created</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCourses.map((course) => (
                <tr key={course.id}>
                  <td className="faculty">
                    {(db?.faculties || []).find((f) => f.id === course.facultyId)?.abbreviation}
                  </td>
                  <td className="name">{course.name}</td>
                  <td className="duration">{course.durationYears} years</td>
                  <td className="date">
                    {formatTimestamp(course.createdAt)}
                  </td>
                  <td className="date subtle">{formatTimestamp(course.updatedAt || course.createdAt)}</td>
                  <td className="actions">
                    <button
                      className="btn-icon edit"
                      onClick={() => handleEdit(course)}
                      disabled={isLoading}
                      title="Edit course"
                    >
                      <SystemIcon name="pencil" size={14} />
                    </button>
                    <button
                      className="btn-icon delete"
                      onClick={() => handleDelete(course)}
                      disabled={isLoading}
                      title="Delete course"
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
