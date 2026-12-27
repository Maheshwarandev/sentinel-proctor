import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['admin', 'brother', 'worker', 'candidate', 'org-admin', 'trainer', 'supervisor', 'parent'],
    default: 'brother' 
  },
  sessionVersion: {type: Number, default: 0},
  mfaSecret: {type: String, select: false},
  mfaPending: {type: String, select: false},
  suspended: {type: Boolean, default: false},
  assignedLearners: {type: [String], default: []},
  assignedTeams: {type: [String], default: []},
  department: { type: String, default: 'Compliance & Proctoring' },
  avatar: { type: String, default: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80' },
  trustScore: { type: Number, default: 100 },
  currentStreak: { type: Number, default: 0 },
  lastCompletedDate: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});

export const User = mongoose.models.User || mongoose.model('User', userSchema);
