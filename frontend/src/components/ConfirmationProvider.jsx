import { createContext, useCallback, useContext, useRef, useState } from "react";
import ActionModal from "./ActionModal.jsx";

const ConfirmationContext = createContext(null);

export function useConfirmation() {
  const confirm = useContext(ConfirmationContext);
  if (!confirm) throw new Error("useConfirmation must be used within ConfirmationProvider");
  return confirm;
}

export default function ConfirmationProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(({
    title = "Are you sure?",
    message = "This action cannot be undone.",
    confirmLabel = "Confirm",
    destructive = false
  } = {}) => new Promise((resolve) => {
    if (resolver.current) resolver.current(false);
    resolver.current = resolve;
    setDialog({ title, message, confirmLabel, destructive });
  }), []);

  function finish(result) {
    resolver.current?.(result);
    resolver.current = null;
    setDialog(null);
  }

  return (
    <ConfirmationContext.Provider value={confirm}>
      {children}
      <ActionModal open={Boolean(dialog)} title={dialog?.title || ""} onClose={() => finish(false)}>
        {dialog && (
          <div className="confirmation-content">
            <p>{dialog.message}</p>
            <div className="row confirmation-actions">
              <button type="button" className="secondary" onClick={() => finish(false)}>Cancel</button>
              <button
                type="button"
                className={dialog.destructive ? "danger" : ""}
                onClick={() => finish(true)}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </ActionModal>
    </ConfirmationContext.Provider>
  );
}
