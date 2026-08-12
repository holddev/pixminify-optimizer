import { toasts } from "../../lib/toastStore";
import { SingleToast } from "./toast/SingleToast";

export function ToastContainer() {
  const activeToasts = toasts.value;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      class="fixed bottom-5 right-5 z-50 flex flex-col gap-3 max-w-sm sm:max-w-md w-full px-4 pointer-events-none"
    >
      {activeToasts.map((item) => (
        <div key={item.id} class="pointer-events-auto">
          <SingleToast item={item} />
        </div>
      ))}
    </div>
  );
}

export default ToastContainer;