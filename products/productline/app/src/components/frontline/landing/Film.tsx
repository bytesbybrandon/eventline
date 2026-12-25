/** The layers of a sheet of film over its host: what it casts, the film, the part turned over, and its sheen. `children` is what is written on it. */
export const Film = ({ children }: { children?: React.ReactNode }) => (
  <>
    <div className="cast" />
    <div className="film film--cut" />
    {children}
    <div className="flap"><div className="film film--flap" /></div>
    <div className="film film--gleam" />
  </>
);
