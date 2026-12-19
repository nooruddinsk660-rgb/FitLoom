import { vi } from "vitest";
// Components call useRouter(); there is no app router when rendering to static markup.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {}, push() {}, replace() {} }) }));
