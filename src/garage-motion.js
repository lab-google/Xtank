// User-driven viewing and decorative model motion are independent.
export function garageMotion(visual,reducedMotion,spinning,holding){
 return {turn:spinning&&!holding,
  ambient:!reducedMotion&&!!(visual?.hover||visual?.radar||visual?.fanRotor)};
}
