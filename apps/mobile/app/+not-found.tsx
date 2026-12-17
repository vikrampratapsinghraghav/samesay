import { Redirect } from "expo-router";

/** Unknown links (old pushes, typos) go home; the gate decides what home is. */
export default function NotFound() {
  return <Redirect href="/" />;
}
