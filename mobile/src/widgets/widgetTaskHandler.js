
import React from 'react';
import CrownlyWidget from './CrownlyWidget';

export async function widgetTaskHandler(props) {
    const { widgetAction, widgetInfo, renderWidget } = props;

    if (widgetInfo.widgetName !== 'CrownlyWidget') {
        return;
    }

    if (
        widgetAction === 'WIDGET_ADDED' ||
        widgetAction === 'WIDGET_UPDATE' ||
        widgetAction === 'WIDGET_RESIZED'
    ) {
        renderWidget(
            <CrownlyWidget
                width={widgetInfo.width}
                height={widgetInfo.height}
            />
        );
    }
}