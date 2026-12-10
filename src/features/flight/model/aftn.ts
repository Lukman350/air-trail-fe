// JSON shapes of the backend AFTN and JetPhotos endpoints
export interface JetPhotosResponse {
  Reg: string;
  Images: JetPhotoImage[] | null;
}

export interface JetPhotoImage {
  Image: string;
  Link: string;
  Thumbnail: string;
  DateTaken: string;
  DateUploaded: string;
  Location: string;
  Photographer: string;
  Aircraft: string;
  Serial: string;
  Airline: string;
}

export interface AftnAirport {
  city: string;
  country: string;
  airport_name: string;
}

export interface AftnResponse {
  datetime: string;
  registration: string;
  departure: string;
  destination: string;
  duration: string;
  speed: string;
  altitude: string;
  route: string;
  raw: string;
  dof: string;
  etaProgress: number;
  message_type: string;
  call_sign: string;
  aircraft_type: string;
  departure_time: string;
  schedule_departure_utc: string;
  schedule_destination_utc: string;
  actual_departure_utc: string;
  departure_airport: AftnAirport;
  destination_airport: AftnAirport;
}
