/**
 * Centralized portfolio data for Nguyen Cong Vu's 3D AR Desk Portfolio.
 * Edit education details, skills, projects, or contact links here.
 */

import saveBiteBanner from "../images/hero_banner.png";
import powerHubBanner from "../images/banner1.png";
import smartHomeBanner from "../images/banner2.jpg";
import roomBanner from "../images/banner3.png";

import envelopeIcon from "../images/socials/envelope.svg";
import gitHubIcon from "../images/socials/github.svg";
import linkedInIcon from "../images/socials/linkedin.svg";

export const PROFILE = {
  name: "Nguyen Cong Vu",
  title: "Creator & Developer",
  tagline: "Embedded Systems • IoT • Interactive Web",
  location: "Ho Chi Minh City, Vietnam",
  email: "sinecosmicrosoft@gmail.com",
  gitHub: "https://github.com/MrSineCos",
  linkedIn: "https://www.linkedin.com/in/nguy%E1%BB%85n-c%C3%B4ng-v%C5%A9-055579312/",
  socials: [
    {
      id: "email",
      label: "Email",
      value: "sinecosmicrosoft@gmail.com",
      href: "mailto:sinecosmicrosoft@gmail.com",
      icon: envelopeIcon,
      external: false,
    },
    {
      id: "github",
      label: "GitHub",
      value: "github.com/MrSineCos",
      href: "https://github.com/MrSineCos",
      icon: gitHubIcon,
      external: true,
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      value: "Nguyen Cong Vu",
      href: "https://www.linkedin.com/in/nguy%E1%BB%85n-c%C3%B4ng-v%C5%A9-055579312/",
      icon: linkedInIcon,
      external: true,
    },
  ],
};

export const ABOUT = {
  heading: "About Me",
  subheading: "Computer Engineering Student & Maker",
  description:
    "I'm a final-year Computer Engineering student at Ho Chi Minh City University of Technology (HCMUT). I enjoy working where hardware meets software, from embedded systems and IoT devices to applications such as chatbots and games.",
  passion:
    "I'm passionate about turning ideas into practical products that improve everyday life. I thrive in collaborative environments where I can contribute my skills, learn from others, and explore new technologies.",
  skills: [
    "C/C++",
    "Python",
    "MicroPython",
    "STM32",
    "ESP32/ESP8266",
    "FreeRTOS",
    "IoT & MQTT",
    "PCB Design",
    "Git & GitHub",
  ],
  quote:
    "Imagination is more important than knowledge. For knowledge is limited, whereas imagination embraces the entire world, stimulating progress, giving birth to evolution.",
  quoteAuthor: "Albert Einstein",
};

export const EDUCATION = {
  heading: "Education",
  entries: [
    {
      school: "Ho Chi Minh University of Technology (HCMUT)",
      vietnameseName: "Vietnam National University — Ho Chi Minh City (VNU-HCM)",
      degree: "Embedded Programming & Computer Engineering",
      period: "Undergraduate Student",
      status: "In Progress",
      focus: [
        "Microcontrollers & Embedded Systems (STM32, ESP32, Arduino)",
        "Digital Logic Design & Electronic Circuits",
        "IoT Systems & Smart Device Automation",
        "Software Engineering & Multi-disciplinary Projects",
      ],
    },
  ],
};

export const PROJECTS = [
  {
    id: "savebite",
    code: "PRJ-01",
    tab: "SaveBite",
    title: "SaveBite — Food Surplus Sharing Web App",
    shortSummary: "Community platform connecting surplus food with people in need.",
    description:
      "A web platform connecting people who have surplus food with those in need, helping reduce food waste across the community.",
    url: "https://save-bite.app/",
    urlLabel: "Open SaveBite Live ↗",
    banner: saveBiteBanner,
    folderColor: "#4f7a68",
    accentColor: "#6be3b4",
    tags: ["Web App", "Community", "Sustainability"],
  },
  {
    id: "powerhub",
    code: "PRJ-02",
    tab: "PowerHub",
    title: "PowerHub — Energy Management Platform",
    shortSummary: "Smart power consumption monitoring & optimization project.",
    description:
      "A multi-disciplinary project building an energy monitoring and management platform that helps users track and optimize electricity consumption.",
    url: "https://github.com/HuyHaloed/PowerHub",
    urlLabel: "View PowerHub on GitHub ↗",
    banner: powerHubBanner,
    folderColor: "#3e6580",
    accentColor: "#63d2ff",
    tags: ["IoT", "Energy Monitoring", "Multi-disciplinary"],
  },
  {
    id: "smarthome",
    code: "PRJ-03",
    tab: "Smart Home",
    title: "Digital Logic — Smart Home Operation",
    shortSummary: "Logic-circuit-based smart home control and automation system.",
    description:
      "A Digital Logic Design course project building a hardware logic-circuit system to control and operate smart home appliances.",
    url: "https://github.com/MrSineCos/DA_TKLL",
    urlLabel: "View DA_TKLL on GitHub ↗",
    banner: smartHomeBanner,
    folderColor: "#8c6142",
    accentColor: "#ffc27a",
    tags: ["Digital Logic", "Smart Home", "Hardware"],
  },
  {
    id: "room-management",
    code: "PRJ-04",
    tab: "Room Mgmt",
    title: "Room Management System",
    shortSummary: "Room information, booking, and real-time occupancy tracking.",
    description:
      "A management system supporting room records, reservations, and real-time occupancy tracking efficiently.",
    url: "https://github.com/MrSineCos/Room-management-system",
    urlLabel: "View Room System on GitHub ↗",
    banner: roomBanner,
    folderColor: "#6c527a",
    accentColor: "#d3a8ff",
    tags: ["Management System", "Database", "Booking"],
  },
  {
    id: "creations-experiments",
    kind: "creations",
    code: "LAB-05",
    tab: "Creations",
    title: "Creations & Experiments",
    shortSummary: "Personal hardware prototypes, AI experiments & interactive side builds.",
    description:
      "A collection of personal lab prototypes and creative experiments exploring IoT automation, AI voice interaction, and computer vision.",
    items: [
      "Chatbot-controlled smart home automation system",
      "Voice-mimicking AI chatbot",
      "Camera-based hand-gesture laptop controller",
      "And many other exciting experiments...",
    ],
    url: null,
    urlLabel: null,
    // To add your photo later: import your image at the top of this file and assign it to `banner` below.
    banner: null,
    quote: "Any sufficiently advanced technology is indistinguishable from magic.",
    quoteAuthor: "Arthur C. Clarke",
    folderColor: "#2f6b64",
    accentColor: "#3ef0b4",
    tags: ["Hardware Lab", "AI & Vision", "Prototypes"],
  },
];

export const AI_ASSISTANT_DATA = {
  assistantName: "ARIA",
  defaultBlueprintId: "tank",
  blueprints: [
    {
      id: "tank",
      code: "CAD-01",
      projectName: "Ares",
      name: "Main Battle Tank",
      shortName: "Ares // Tank",
      category: "Armored Concept",
      summary: "Modular turret armament (gun or missile) with tracked or wheeled mobility.",
      defaultModules: {
        turretType: "gun",
        gunWeapon: "heavy-cannon",
        missileWeapon: "guided-missile",
        mobility: "tracked",
      },
      moduleGroups: [
        {
          key: "turretType",
          label: "Turret System",
          options: [
            { value: "gun", label: "Gun Turret", shortLabel: "Gun Turret" },
            { value: "missile", label: "Missile Turret", shortLabel: "Missile Turret" },
          ],
        },
        {
          key: "gunWeapon",
          label: "Gun Armament",
          when: { key: "turretType", value: "gun" },
          options: [
            { value: "heavy-cannon", label: "Heavy Cannon", shortLabel: "Heavy Cannon" },
            { value: "machine-gun", label: "Machine Gun", shortLabel: "Machine Gun" },
          ],
        },
        {
          key: "missileWeapon",
          label: "Missile Payload",
          when: { key: "turretType", value: "missile" },
          options: [
            { value: "rocket", label: "Rocket Pod", shortLabel: "Rocket Pod" },
            { value: "guided-missile", label: "Guided Missile", shortLabel: "Guided Missile" },
          ],
        },
        {
          key: "mobility",
          label: "Mobility",
          options: [
            { value: "tracked", label: "Tracked", shortLabel: "Tracked" },
            { value: "wheeled", label: "Wheeled 8x8", shortLabel: "Wheeled" },
          ],
        },
      ],
      chat: [
        {
          sender: "ARIA",
          text: "Ares chassis ring is calibrated. Turret swap takes under 20 min in CAD.",
        },
        {
          sender: "VU",
          text: "Let's compare gun turret recoil load against the guided missile pod.",
        },
        {
          sender: "ARIA",
          text: "Running center-of-mass check for both tracked and wheeled bases.",
        },
      ],
      typingPrompt: "VU: Reviewing Ares turret & mobility balance",
    },
    {
      id: "rover",
      code: "CAD-02",
      projectName: "Atlas",
      name: "Autonomous Rover",
      shortName: "Atlas // Rover",
      category: "Unmanned Ground Vehicle",
      summary: "Configurable vision sensor, optional robotic arm & upper solar panel.",
      defaultModules: {
        vision: "camera",
        roboticArm: true,
        solarPanel: true,
      },
      moduleGroups: [
        {
          key: "vision",
          label: "Vision Sensor",
          options: [
            { value: "camera", label: "Optical Camera", shortLabel: "Optical Cam" },
            { value: "infrared", label: "Infrared IR", shortLabel: "Infrared IR" },
          ],
        },
        {
          key: "roboticArm",
          label: "Robotic Arm",
          options: [
            { value: true, label: "Installed", shortLabel: "Arm: On" },
            { value: false, label: "None", shortLabel: "Arm: Off" },
          ],
        },
        {
          key: "solarPanel",
          label: "Solar Panel",
          options: [
            { value: true, label: "Installed", shortLabel: "Solar: On" },
            { value: false, label: "None", shortLabel: "Solar: Off" },
          ],
        },
      ],
      chat: [
        {
          sender: "ARIA",
          text: "Atlas power budget updated. Solar deck adds +38% runtime outdoors.",
        },
        {
          sender: "VU",
          text: "Check robotic arm reach when switching to the infrared vision module.",
        },
        {
          sender: "ARIA",
          text: "Clearance verified — zero occlusion across the front 120° sensor arc.",
        },
      ],
      typingPrompt: "VU: Tuning Atlas vision & arm payload",
    },
    {
      id: "solar-uav",
      code: "CAD-03",
      projectName: "Zephyr",
      name: "Solar Fixed-Wing UAV",
      shortName: "Zephyr // UAV",
      category: "Long-Endurance Aerial Concept",
      summary: "High-aspect solar wings with optional recon gimbal & nose or twin-wing props.",
      defaultModules: {
        reconCamera: true,
        propulsion: "nose",
      },
      moduleGroups: [
        {
          key: "reconCamera",
          label: "Recon Camera",
          options: [
            { value: true, label: "Installed", shortLabel: "Camera: On" },
            { value: false, label: "None", shortLabel: "Camera: Off" },
          ],
        },
        {
          key: "propulsion",
          label: "Propulsion",
          options: [
            { value: "nose", label: "Nose Prop", shortLabel: "Nose Prop" },
            { value: "twin-wing", label: "Twin Wing Props", shortLabel: "Twin Wing" },
          ],
        },
      ],
      chat: [
        {
          sender: "ARIA",
          text: "Zephyr solar wing fill is 82%. Drag penalty for belly gimbal is minimal.",
        },
        {
          sender: "VU",
          text: "Compare nose prop efficiency against twin wing nacelles in cruise.",
        },
        {
          sender: "ARIA",
          text: "Twin props clear the nose bay and add redundancy; logging thrust curve.",
        },
      ],
      typingPrompt: "VU: Checking Zephyr prop layout & recon pod",
    },
  ],
};
