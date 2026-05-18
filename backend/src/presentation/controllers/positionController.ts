import { Request, Response } from 'express';
import { findCandidatesByPosition } from '../../application/services/positionService';

export const getCandidatesByPosition = async (req: Request, res: Response) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid ID format' });
    }
    try {
        const candidates = await findCandidatesByPosition(id);
        res.json(candidates);
    } catch (error) {
        if (error instanceof Error && error.message === 'Position not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: 'Internal Server Error' });
    }
};
