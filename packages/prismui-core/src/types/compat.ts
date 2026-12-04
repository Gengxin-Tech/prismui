/// <reference lib="esnext.collection" preserve="true" />
import type * as React from 'react';

// Legacy React dependencies still declare their return type as JSX.Element.
declare global {
  namespace JSX {
    interface Element extends React.ReactElement<any, any> {}
  }
}

export {};
