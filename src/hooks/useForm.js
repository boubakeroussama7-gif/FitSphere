import { useCallback, useState } from "react";

/** Tiny controlled-form helper: values + `bind(name)` props + reset. */
export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");

  const setField = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
  }, []);

  const bind = (name, type) => ({
    value: values[name] ?? "",
    onChange: (e) => {
      const target = e.target;
      setField(name, type === "checkbox" ? target.checked : target.value);
    },
  });

  const reset = useCallback((next) => {
    setValues(next ?? initial);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { values, setField, bind, reset, error, setError, setValues };
}
