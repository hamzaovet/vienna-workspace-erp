import mongoose from 'mongoose';
import { UserRole } from '@/app/lib/enums';

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: [true, 'Password is required']
  },
  role: {
    type: String,
    enum: Object.values(UserRole),
    default: UserRole.ADMIN
  },
  email: {
    type: String,
    required: false,
    default: null
  },
  // Module toggles — Super_Admin always has all modules.
  // Admin can toggle manufacturing on/off via the settings panel.
  moduleManufacturing: {
    type: Boolean,
    default: false  // off by default for new Admins
  }
}, {
  timestamps: true
});

if (mongoose.models.User) {
  delete mongoose.models.User;
}
const User = mongoose.model('User', UserSchema);

export default User;
