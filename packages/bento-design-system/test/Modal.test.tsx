import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { BentoProvider, Modal, TextArea, TextField, unsafeLocalizedString } from "../src";
import { defaultMessages } from "../src/defaultMessages/en";

type PrimaryAction = { onPress: () => unknown; isDisabled?: boolean };

function TestModal({ primaryAction }: { primaryAction: PrimaryAction }) {
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  return (
    <Modal
      title={unsafeLocalizedString("Title")}
      onClose={() => {}}
      primaryAction={{ label: unsafeLocalizedString("Submit"), ...primaryAction }}
      secondaryAction={{ label: unsafeLocalizedString("Cancel"), onPress: () => {} }}
      loadingMessage={unsafeLocalizedString("Submitting")}
    >
      <TextField label={unsafeLocalizedString("Name")} value={text} onChange={setText} />
      <TextArea label={unsafeLocalizedString("Notes")} value={notes} onChange={setNotes} />
    </Modal>
  );
}

function renderModal(primaryAction: PrimaryAction) {
  return render(
    <BentoProvider defaultMessages={defaultMessages}>
      <TestModal primaryAction={primaryAction} />
    </BentoProvider>
  );
}

const nameInput = () => screen.getByRole("textbox", { name: "Name" });

// The primary action's loading state is reset asynchronously, so we flush it inside `act`
const keyDown = (element: HTMLElement, init: KeyboardEventInit & { keyCode?: number }) =>
  act(async () => {
    fireEvent.keyDown(element, init);
  });

const notesInput = () => screen.getByRole("textbox", { name: "Notes" });

describe("Modal 'Enter' key handling", () => {
  test("triggers the primary action when pressing Enter in a text field", async () => {
    const onPress = vi.fn();
    renderModal({ onPress });

    await keyDown(nameInput(), { key: "Enter", code: "Enter" });

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("does not trigger a disabled primary action", async () => {
    const onPress = vi.fn();
    renderModal({ onPress, isDisabled: true });

    await keyDown(nameInput(), { key: "Enter", code: "Enter" });

    expect(onPress).not.toHaveBeenCalled();
  });

  test("does not trigger the primary action when pressing Enter in a textarea", async () => {
    const onPress = vi.fn();
    renderModal({ onPress });

    await keyDown(notesInput(), { key: "Enter", code: "Enter" });

    expect(onPress).not.toHaveBeenCalled();
  });

  test("does not trigger the primary action when Enter confirms an IME composition", async () => {
    const onPress = vi.fn();
    renderModal({ onPress });

    // Chrome: key is "Process" and keyCode is 229 while composing
    await keyDown(nameInput(), { key: "Process", code: "Enter", keyCode: 229 });
    // Safari/Firefox: key may be "Enter" while `isComposing` is true
    await keyDown(nameInput(), { key: "Enter", code: "Enter", isComposing: true });

    expect(onPress).not.toHaveBeenCalled();
  });

  test("does not trigger the primary action when the event was already handled", () => {
    const onPress = vi.fn();
    renderModal({ onPress });

    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      code: "Enter",
      bubbles: true,
      cancelable: true,
    });
    event.preventDefault();
    act(() => {
      nameInput().dispatchEvent(event);
    });

    expect(onPress).not.toHaveBeenCalled();
  });

  test("shows the loading state and ignores Enter while the primary action is pending", async () => {
    let resolve: () => void = () => {};
    const onPress = vi.fn(
      () =>
        new Promise<void>((r) => {
          resolve = r;
        })
    );
    renderModal({ onPress });

    await keyDown(nameInput(), { key: "Enter", code: "Enter" });
    expect(await screen.findByText("Submitting")).toBeInTheDocument();

    await keyDown(nameInput(), { key: "Enter", code: "Enter" });
    expect(onPress).toHaveBeenCalledTimes(1);

    await act(async () => resolve());
    expect(screen.queryByText("Submitting")).not.toBeInTheDocument();
  });
});
