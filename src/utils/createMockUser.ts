import type { User } from "../types/user";
import uuid from 'react-native-uuid';

export function createMockUser(email: string, verified: boolean = false): User {
  return {
    id: `user_${uuid.v4()}`,
    displayName: email.includes("@") ? email.split("@")[0] : email,
    email,
    verified,
    musicPreferences: [],
    travelPreferences: [],
    universityId: undefined,
    universityName: undefined,
    campusId: undefined,
    campusName: undefined,
    tripsCompleted: 0,
    rating: 5.0,
  };
}
