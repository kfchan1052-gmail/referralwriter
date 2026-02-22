"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertCircle, CheckCircle, Loader2, Plus, Pencil, Trash2, X, Users } from "lucide-react"
import type { User } from "@/components/login-page"

const API_URL = "http://localhost:3003"

interface AdminPanelProps {
  currentUser: User
  onClose: () => void
}

interface UserRow {
  user_id: number
  account_no: string
  username: string
  role: string
  first_name: string
  last_name: string
  salutation: string
  speciality: string
  clinic_name: string
  email: string
  phone: string
}

const EMPTY_FORM = {
  username: "", password: "", role: "Doctor",
  salutation: "Dr", first_name: "", last_name: "", post_nominals: "",
  speciality: "", clinic_name: "", address_line1: "", address_line2: "",
  phone: "", email: "", provider_number: "", ahpra_number: ""
}

export function AdminPanel({ currentUser, onClose }: AdminPanelProps) {
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { fetchUsers() }, [])

  async function fetchUsers() {
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/users`, { credentials: "include" })
      const data = await res.json()
      if (data.success) setUsers(data.data)
    } catch {
      setStatus({ type: "error", message: "Failed to load users." })
    } finally {
      setLoading(false)
    }
  }

  function startCreate() {
    setEditingId(null)
    setForm({ ...EMPTY_FORM })
    setShowForm(true)
    setStatus(null)
  }

  function startEdit(user: UserRow) {
    setEditingId(user.user_id)
    setForm({
      username: user.username, password: "",
      role: user.role, salutation: user.salutation || "Dr",
      first_name: user.first_name || "", last_name: user.last_name || "",
      post_nominals: "", speciality: user.speciality || "",
      clinic_name: user.clinic_name || "", address_line1: "",
      address_line2: "", phone: user.phone || "",
      email: user.email || "", provider_number: "", ahpra_number: ""
    })
    setShowForm(true)
    setStatus(null)
  }

  async function handleSubmit() {
    if (!form.username) {
      setStatus({ type: "error", message: "Username is required." })
      return
    }
    if (!editingId && !form.password) {
      setStatus({ type: "error", message: "Password is required for new users." })
      return
    }
    setSubmitting(true)
    setStatus(null)
    try {
      const url = editingId ? `${API_URL}/api/users/${editingId}` : `${API_URL}/api/users`
      const method = editingId ? "PUT" : "POST"
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (data.success) {
        setStatus({ type: "success", message: editingId ? "User updated." : `User created. Account: ${data.account_no}` })
        setShowForm(false)
        fetchUsers()
      } else {
        setStatus({ type: "error", message: data.error || "Failed to save user." })
      }
    } catch {
      setStatus({ type: "error", message: "Server error." })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(userId: number, username: string) {
    if (!confirm(`Delete user "${username}"? This cannot be undone.`)) return
    try {
      const res = await fetch(`${API_URL}/api/users/${userId}`, {
        method: "DELETE",
        credentials: "include",
      })
      const data = await res.json()
      if (data.success) {
        setStatus({ type: "success", message: "User deleted." })
        fetchUsers()
      } else {
        setStatus({ type: "error", message: data.error || "Failed to delete." })
      }
    } catch {
      setStatus({ type: "error", message: "Server error." })
    }
  }

  const f = (key: string, value: string) => setForm(prev => ({ ...prev, [key]: value }))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <h2 className="text-sm font-semibold uppercase tracking-wider">User Management</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-7 w-7 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-6">
          {/* Status message */}
          {status && (
            <div className={`mb-4 flex items-center gap-2 rounded-md px-3 py-2 text-xs ${status.type === "success" ? "bg-green-50 text-green-700" : "bg-destructive/10 text-destructive"}`}>
              {status.type === "success" ? <CheckCircle className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
              {status.message}
            </div>
          )}

          {/* User form */}
          {showForm && (
            <div className="mb-6 rounded-lg border border-border bg-muted/30 p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {editingId ? "Edit User" : "Create New User"}
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Username *</Label>
                  <Input value={form.username} onChange={e => f("username", e.target.value)} className="mt-1 h-8 text-xs" disabled={!!editingId} />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{editingId ? "New Password (leave blank to keep)" : "Password *"}</Label>
                  <Input type="password" value={form.password} onChange={e => f("password", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Role</Label>
                  <Select value={form.role} onValueChange={v => f("role", v)}>
                    <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Admin">Admin</SelectItem>
                      <SelectItem value="Doctor">Doctor</SelectItem>
                      <SelectItem value="Receptionist">Receptionist</SelectItem>
                      <SelectItem value="Read-only">Read-only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Salutation</Label>
                  <Input value={form.salutation} onChange={e => f("salutation", e.target.value)} className="mt-1 h-8 text-xs" placeholder="Dr" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">First Name</Label>
                  <Input value={form.first_name} onChange={e => f("first_name", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Last Name</Label>
                  <Input value={form.last_name} onChange={e => f("last_name", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Post Nominals</Label>
                  <Input value={form.post_nominals} onChange={e => f("post_nominals", e.target.value)} className="mt-1 h-8 text-xs" placeholder="BDS FRACDS" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Speciality</Label>
                  <Input value={form.speciality} onChange={e => f("speciality", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Clinic Name</Label>
                  <Input value={form.clinic_name} onChange={e => f("clinic_name", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs text-muted-foreground">Address Line 1</Label>
                  <Input value={form.address_line1} onChange={e => f("address_line1", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Address Line 2</Label>
                  <Input value={form.address_line2} onChange={e => f("address_line2", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Phone</Label>
                  <Input value={form.phone} onChange={e => f("phone", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Email</Label>
                  <Input value={form.email} onChange={e => f("email", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Provider Number</Label>
                  <Input value={form.provider_number} onChange={e => f("provider_number", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">AHPRA Number</Label>
                  <Input value={form.ahpra_number} onChange={e => f("ahpra_number", e.target.value)} className="mt-1 h-8 text-xs" />
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={handleSubmit} disabled={submitting} className="h-7 text-xs">
                  {submitting ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" />Saving...</> : "Save User"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowForm(false)} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {/* Users table */}
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">All Users</h3>
            <Button size="sm" onClick={startCreate} className="h-7 text-xs">
              <Plus className="mr-1 h-3 w-3" /> Add User
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Account</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Username</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Name</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Role</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Clinic</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Email</th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user, i) => (
                    <tr key={user.user_id} className={i % 2 === 0 ? "bg-background" : "bg-muted/20"}>
                      <td className="px-3 py-2 font-mono text-muted-foreground">{user.account_no}</td>
                      <td className="px-3 py-2 font-medium">{user.username}</td>
                      <td className="px-3 py-2">{[user.salutation, user.first_name, user.last_name].filter(Boolean).join(" ")}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          user.role === "Admin" ? "bg-primary/10 text-primary" :
                          user.role === "Doctor" ? "bg-blue-50 text-blue-700" :
                          user.role === "Receptionist" ? "bg-green-50 text-green-700" :
                          "bg-muted text-muted-foreground"}`}>
                          {user.role}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{user.clinic_name}</td>
                      <td className="px-3 py-2 text-muted-foreground">{user.email}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => startEdit(user)} className="h-6 w-6 p-0">
                            <Pencil className="h-3 w-3" />
                          </Button>
                          {user.user_id !== currentUser.user_id && (
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(user.user_id, user.username)} className="h-6 w-6 p-0 text-destructive hover:text-destructive">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
