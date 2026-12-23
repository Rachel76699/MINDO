export interface Access {
  approved: boolean
  admin: boolean
}

export interface PendingUser {
  id: string
  name: string
  email: string
  createdAt: string
}
