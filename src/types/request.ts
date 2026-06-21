export type RequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';

export interface SeatRequest {
  id: string;
  tripId: string;
  occurrenceDate: string;
  requesterId: string;
  requesterName: string;
  driverId: string;
  status: RequestStatus;
  repeatRecurring?: boolean;
  createdAt: string;
}
