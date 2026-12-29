"use client";
import { SignInLink } from "./navigation";
import { Modal } from "./primitives";
export function CheckoutSignIn({ resume, onClose }: { resume: string; onClose: () => void }) {
  return (
    <Modal title="Отслеживайте статус заявки в личном кабинете" onClose={onClose}>
      <div className="stack">
        <p>
          Войдите, чтобы завершить отправку заявки, отслеживать её статус и выбрать способ оплаты. При недоступности
          черновика браузера потребуется повторно ввести контактные данные.
        </p>
        <SignInLink next={resume + "#configure"}>Войти в личный кабинет</SignInLink>
      </div>
    </Modal>
  );
}
