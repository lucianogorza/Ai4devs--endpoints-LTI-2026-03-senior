import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const findCandidatesByPosition = async (positionId: number) => {
    const position = await prisma.position.findUnique({ where: { id: positionId } });
    if (!position) throw new Error('Position not found');

    const applications = await prisma.application.findMany({
        where: { positionId },
        include: {
            candidate: { select: { id: true, firstName: true, lastName: true } },
            interviewStep: { select: { name: true } },
            interviews: { select: { score: true } },
        },
    });

    return applications.map(app => {
        const scores = app.interviews
            .map(i => i.score)
            .filter((s): s is number => s !== null);
        const averageScore = scores.length > 0
            ? parseFloat((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
            : null;

        return {
            candidateId: app.candidate.id,
            fullName: `${app.candidate.firstName} ${app.candidate.lastName}`,
            currentInterviewStep: app.interviewStep.name,
            averageScore,
        };
    });
};
