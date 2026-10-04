import type { StudentStatus } from "../store/model";

export const INITIAL_PROMPTS: Readonly<
  Record<StudentStatus, string>
> = {
  off_camera:
    "Hi there! I noticed your camera is off and just wanted to check in with you!\n😄 Having cameras on is an important soft skill we strive to build in this\nclass, and is a requirement. Would you be able to turn your camera on, in\norder to stay with us?",
  out_of_frame:
    "Hi there! We noticed you're not fully visible on camera right now - just\nwanted to check in with you! 😄 Being present and engaged is something we're\nworking on together as a class skill, and it really helps create that\ncollaborative learning environment we're going for. Would you mind making\nsure you're fully visible and staying present with us?",
  phone:
    "Hi there! We noticed you're calling in from a phone and wanted to check in!\n😄 In order to be on the same page as your peers & fully participate in\nsession today, you'll need to call in from a computer. Would you be able to\ncall in again on your computer, in order to stay with us?",
  moving_vehicle:
    "Hello!\n\nIt looks like you are on the move in a vehicle currently.\n\nWe ask that you please exit the Zoom currently and then rejoin once you are\nable to fulfill Codepath's standards of engagement for being in this space:\n\n- Cameras on + visible in frame\n- Calling in from a computer\n- Calling in from a singular, stable location\n\nThank you!",
  distracted:
    "Hi there! We noticed you're not fully visible on camera right now - just\nwanted to check in with you! 😄 Being present and engaged is something we're\nworking on together as a class skill, and it really helps create that\ncollaborative learning environment we're going for. Would you mind making\nsure you're fully visible and staying present with us?",
};

export const STANDARD_PROMPT_2_ENDING =
  "If I don't hear from you or see a change by the :XX mark, I'll be moving you\nto the waiting room for a few minutes to get your attention!";

export const VEHICLE_PROMPT_2_ENDING =
  "If I don't see a change by the :XX mark, I'll need to remove you from the\nsession for the day!";

export const WAITING_ROOM_MESSAGE =
  "Hi waiting room! If you are placed here, you have been momentarily removed\nfrom session because you may not have fulfilled one or more of Codepath's\nstandards of engagement in this space:\n\n- Cameras on + visible in frame\n- Calling in from a computer\n- Calling in from a singular, stable location\n\nYou were placed in this room after Codepathers attempted to reach out to you\nat least 2 times.\n\nDon't worry! You'll get re-admitted, and get the chance to fulfill these\nstandards of engagement before you get fully removed from the day. The time\nof re-admit is the :XX mark. Please use this time to get fully settled in &\nready to participate when you're back in our space!";

export const RETURN_MESSAGE =
  "Hi there and welcome back! I'm re-boosting my ask above - would you be able\nto take a look and see if you can adjust in order to stay with us today?\n\nIf I don't receive a response or see a change by the :XX mark, I'll need to\nremove you from session for the day, which will prevent you from rejoining\nand will likely cause you to incur an absence.\n\nWe want you here - so let's get green on the standards of engagement\ntogether! 🧡";

export const QUICK_REPLIES = [
  {
    id: "stepped_away",
    label: "I stepped away briefly",
    message:
      "Thank you for the response! As a reminder, if you need to step away for any\nreason, please exit the Codepath space entirely - you're able to rejoin when\nyou are back at your keyboard, present + engaged once more!",
  },
  {
    id: "camera_not_working",
    label: "My camera isn't working",
    message:
      "Thank you for letting me know! Since we do ask that students be cams on\nwhile they're in our space, I'd like to work together with you to see if we\ncan figure out a way to keep you here today. Do you think you could join the\nmeeting with your laptop + phone, and have your phone serve as your webcam\nfor today?",
  },
  {
    id: "exemption_request",
    label: "Can I get an exemption?",
    message:
      "I completely understand, and I really appreciate you making the effort to be\nhere! We hold the same engagement standards across our learning spaces so\neveryone has the opportunity to be on the same page for participation,\ncollaboration, and connection with their learning community.\n\nWe'd love to have you stay if you're able to meet the engagement standards.\nIf not, you can utilize one of your absences for today, or you can take some\ntime to step away to set up your environment and re-join us after!",
  },
] as const;
