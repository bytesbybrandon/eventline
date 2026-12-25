// What the app tells the user about storage and loading; both builds' document hooks report these.
export interface Notice {
  tone: "info" | "error";
  message: string;
}
