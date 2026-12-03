import { fetchUser } from "./api";
import { ThemeContext } from "./ThemeContext";
import { useCounter } from "./useCounter";

export const Button = ({
  onClick,
  label,
}: {
  onClick: () => void;
  label?: string;
}) => {
  const { count } = useCounter();
  return (
    <ThemeContext.Provider value="light">
      <div>
        <button onClick={onClick}>Click me</button>
      </div>
    </ThemeContext.Provider>
  );
};
