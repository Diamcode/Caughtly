import type { ChillPoseId } from './rotation';

export type ChillLayout = {
  viewBox: string;
  sceneW: number;
  sceneH: number;
  bodyW: number;
  bodyH: number;
};

export const CHILL_LAYOUT: Record<ChillPoseId, ChillLayout> = {
  "bath": {
    "viewBox": "8.446 -7.453 195.021 174.859",
    "sceneW": 195.021,
    "sceneH": 174.859,
    "bodyW": 114.757,
    "bodyH": 101.111
  },
  "blanket": {
    "viewBox": "552.400 109.524 164.238 154.352",
    "sceneW": 164.238,
    "sceneH": 154.352,
    "bodyW": 116.253,
    "bodyH": 127.642
  },
  "cushion": {
    "viewBox": "320.000 110.194 202.722 158.128",
    "sceneW": 202.722,
    "sceneH": 158.128,
    "bodyW": 186.721,
    "bodyH": 142.128
  },
  "fish": {
    "viewBox": "11.099 -3.633 192.431 169.930",
    "sceneW": 192.431,
    "sceneH": 169.93,
    "bodyW": 100.717,
    "bodyH": 128.84
  },
  "float": {
    "viewBox": "740.274 105.000 202.682 163.139",
    "sceneW": 202.682,
    "sceneH": 163.139,
    "bodyW": 123.71,
    "bodyH": 111.365
  },
  "read": {
    "viewBox": "101.535 127.351 179.418 119.169",
    "sceneW": 179.418,
    "sceneH": 119.169,
    "bodyW": 142.816,
    "bodyH": 83.764
  },
  "sleep": {
    "viewBox": "8.936 8.828 200.377 145.764",
    "sceneW": 200.377,
    "sceneH": 145.764,
    "bodyW": 150.621,
    "bodyH": 78.732
  },
  "tub": {
    "viewBox": "6.246 -3.680 206.365 169.443",
    "sceneW": 206.365,
    "sceneH": 169.443,
    "bodyW": 184.745,
    "bodyH": 108.848
  }
};
