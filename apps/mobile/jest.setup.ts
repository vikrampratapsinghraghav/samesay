// Test setup. Safe areas come from the library's own test mock (no native view in Jest).
// Everything else native is reached only through src/platform, whose fakes tests pass in.
import mockSafeAreaContext from "react-native-safe-area-context/jest/mock";

jest.mock("react-native-safe-area-context", () => mockSafeAreaContext);
