import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { IconAlert } from '../icons';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);

export function useConfirm(): ConfirmFn {
  return useContext(ConfirmContext);
}

interface Pending {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        setPending({ options, resolve });
      }),
    [],
  );

  const settle = (value: boolean) => {
    pending?.resolve(value);
    setPending(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending ? (
        <Modal
          title={pending.options.title}
          onClose={() => settle(false)}
          width={420}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => settle(false)}>
                {pending.options.cancelText ?? '取消'}
              </button>
              <button
                type="button"
                className={`btn ${pending.options.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => settle(true)}
                autoFocus
              >
                {pending.options.confirmText ?? '确定'}
              </button>
            </>
          }
        >
          <div className={`confirm-body ${pending.options.danger ? 'is-danger' : ''}`}>
            <span className="confirm-icon">
              <IconAlert size={20} />
            </span>
            <p>{pending.options.message}</p>
          </div>
        </Modal>
      ) : null}
    </ConfirmContext.Provider>
  );
}
