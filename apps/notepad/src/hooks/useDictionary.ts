import { useEffect, useState } from "react";
import { loadDictionary, type PronDict } from "../lib/phonetics";

/** The pronouncing dictionary, loaded once in the background. Undefined until it arrives. */
export function useDictionary(): PronDict | undefined {
  const [dict, setDict] = useState<PronDict>();
  useEffect(() => {
    let live = true;
    loadDictionary()
      .then((d) => live && setDict(d))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return dict;
}
