"use strict";
/* Word lists shared by Word Rescue and Typing Rush. */
const WORDS = {
  Animals: "elephant giraffe penguin dolphin kangaroo octopus cheetah flamingo hedgehog squirrel tortoise raccoon panther gorilla butterfly crocodile jellyfish armadillo chameleon porcupine walrus pelican beaver otter lobster",
  Food: "pancake avocado broccoli spaghetti pretzel burrito croissant pineapple blueberry dumpling lasagna mushroom cucumber popcorn cinnamon omelette sandwich cupcake tangerine waffle noodle pumpkin biscuit",
  Space: "asteroid galaxy nebula satellite telescope astronaut comet eclipse gravity orbit meteor rocket jupiter saturn supernova universe crater cosmos lunar quasar planet",
  Nature: "mountain waterfall glacier volcano island canyon desert jungle meadow lagoon savanna tundra harbor river thunder rainbow blizzard forest valley geyser",
  Sports: "basketball volleyball skateboard marathon badminton gymnastics archery surfing fencing karate bowling hockey cycling climbing snorkeling tennis javelin rowing",
  Tech: "keyboard algorithm battery magnet molecule compass circuit laptop robot pixel browser network password database software monitor printer microscope joystick gadget"
};
Object.keys(WORDS).forEach(key => WORDS[key] = WORDS[key].split(" "));
const SHORT_WORDS = ("cat dog sun map box fox jam key owl pen cup hat run red sky ice web zip fun art bat car egg fig gem hop ink joy kit lip mud net oak pie ray sea tea van wax yak zoo " +
  "apple bread chair dance eagle flame grape house image juice knife lemon mango night ocean piano queen river snake tiger voice whale yacht zebra arrow blaze cloud drift " +
  "ember frost glow honey ivory jelly koala maple nova pearl quest rapid storm torch ultra vivid waves spark swift laser ghost magic ninja candy sugar crown").split(" ");
