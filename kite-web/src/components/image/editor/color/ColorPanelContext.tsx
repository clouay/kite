import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export interface ColorTarget {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}

interface ColorPanelContextValue {
  open: boolean;
  target: ColorTarget | null;
  activate: (t: ColorTarget) => void;
  update: (id: string, value: string) => void;
  release: (id: string) => void;
  close: () => void;
}

const ColorPanelContext = createContext<ColorPanelContextValue | null>(null);

export function useColorPanel() {
  return useContext(ColorPanelContext);
}

export function ColorPanelProvider({
  children,
  selectedLayerId,
  tab,
}: {
  children: React.ReactNode;
  selectedLayerId?: string | null;
  tab?: string;
}) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<ColorTarget | null>(null);

  // Close the color panel when leaving settings or switching layers/tabs.
  const prevLayerIdRef = useRef(selectedLayerId);
  const prevTabRef = useRef(tab);

  useEffect(() => {
    if (
      prevLayerIdRef.current !== selectedLayerId ||
      prevTabRef.current !== tab
    ) {
      prevLayerIdRef.current = selectedLayerId;
      prevTabRef.current = tab;
      setOpen(false);
      setTarget(null);
    }
  }, [selectedLayerId, tab]);

  const activate = useCallback((t: ColorTarget) => {
    setTarget(t);
    setOpen(true);
  }, []);

  const update = useCallback((id: string, value: string) => {
    setTarget((t) => {
      if (t && t.id === id && t.value !== value) {
        return { ...t, value };
      }
      return t;
    });
  }, []);

  const release = useCallback((id: string) => {
    setTarget((t) => {
      if (t && t.id === id) {
        setOpen(false);
        return null;
      }
      return t;
    });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setTarget(null);
  }, []);

  const ctx = useMemo(
    () => ({ open, target, activate, update, release, close }),
    [open, target, activate, update, release, close]
  );

  return (
    <ColorPanelContext.Provider value={ctx}>
      {children}
    </ColorPanelContext.Provider>
  );
}
